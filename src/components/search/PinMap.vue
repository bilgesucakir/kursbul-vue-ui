<script setup lang="ts">
/**
 * The map of the course search (docs/tabs/course-search.md section 2): MapLibre with the OpenFreeMap basemap (mapStyle.ts), one button per pin.
 *  - Each pin is a real <button> (reachable and openable with the keyboard) shaped like a map pin (an SVG made with DOM calls, tip on the point),
 *    with the course count in its head when the place has more than one course, and opens a small box above it.
 *  - In a wide view (the parent sends `clusters`) round count bubbles are drawn instead; pressing one tells the parent (`pick`), which zooms to it.
 *  - The parent can ask the map to fit an area or fly to a point (`fit`).
 *  - "Konumumu bul": a round button at the bottom right asks the parent (`locate`); the person's position (`me`) is a blue dot.
 *  - The box is built from DOM nodes with textContent, never from HTML: names and kurum names are written by users.
 *  - The map reports the visible area (debounced) so the parent can ask the API for it.
 * The map code is loaded on demand (loadMap.ts). If it cannot start (no WebGL, no network, the style cannot load) the parent is told
 * with `failed`, and shows the list instead.
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { Map as MlMap, Marker, Offset, Popup } from 'maplibre-gl'
import { loadMapLibre } from '@/components/map/loadMap'
import { mapStyleUrl } from '@/components/map/mapStyle'
import { formatLira } from '@/format'
import { t } from '@/i18n'
import type { MapCluster, MapPin } from '@/api/types'
import type { Bounds, MapView } from '@/search/mapArea'

/** A request to move the map: fit an area (not past `maxZoom`), or fly to a point at `zoom`. */
export interface MapFit {
  id: number
  bounds?: Bounds
  maxZoom?: number
  point?: { lat: number; lng: number }
  zoom?: number
}

const props = defineProps<{
  view: MapView
  pins: MapPin[]
  clusters?: MapCluster[]
  fit?: MapFit | null
  me?: { lat: number; lng: number } | null
  locating?: boolean
}>()
const emit = defineEmits<{ bounds: [bounds: Bounds, zoom: number]; pick: [cluster: MapCluster]; failed: []; locate: []; place: [pin: MapPin] }>()

const router = useRouter()
const container = ref<HTMLElement | null>(null)
let map: MlMap | null = null
let ml: typeof import('maplibre-gl') | null = null
let markers: { marker: Marker; el: HTMLButtonElement }[] = []
let clusterMarkers: Marker[] = []
let meMarker: Marker | null = null
let popup: Popup | null = null
let popupFor: HTMLButtonElement | null = null
let moveTimer: number | undefined
let gone = false

const MOVE_DEBOUNCE_MS = 450
const SVG_NS = 'http://www.w3.org/2000/svg'
/** Space kept around the area when fitting. */
/** Room around fitted points; more at the top, since a pin stands about 55 px above its point. */
const FIT_PADDING = { top: 80, bottom: 40, left: 56, right: 56 }

function emitBounds(): void {
  if (!map) return
  const b = map.getBounds()
  emit('bounds', { minLat: b.getSouth(), minLng: b.getWest(), maxLat: b.getNorth(), maxLng: b.getEast() }, map.getZoom())
}

function link(href: string, text: string, className: string): HTMLAnchorElement {
  const a = document.createElement('a')
  a.href = router.resolve(href).href
  a.className = className
  a.textContent = text
  a.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    void router.push(href)
  })
  return a
}

function line(text: string, className: string): HTMLParagraphElement {
  const p = document.createElement('p')
  p.className = className
  p.textContent = text
  return p
}

/** The small box of a pin: only text and links. */
function boxFor(pin: MapPin): HTMLElement {
  const box = document.createElement('div')
  box.className = 'kb-pin-box'
  // Only a pin of one course has a box; a pin of several narrows the list under the map instead (owner 2026-12-23)
  const list = document.createElement('div')
  list.className = 'kb-pin-list'
  box.appendChild(list)
  for (const c of pin.courses.slice(0, 1)) {
    const item = document.createElement('div')
    item.className = 'kb-pin-course'
    item.appendChild(link(`/courses/${c.id}`, c.name, 'kb-pin-name'))
    item.appendChild(line(c.providerName, 'kb-pin-line'))
    const price = c.free ? t.search.free : c.monthlyPrice !== null ? t.search.perMonth(formatLira(c.monthlyPrice)) : ''
    if (price) item.appendChild(line(price, 'kb-pin-line kb-pin-price'))
    list.appendChild(item)
  }
  return box
}

/** The pin: a teardrop with the tip at the bottom, the count in the head when there is more than one course. Built with DOM calls only. */
function pinShape(count: number): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('viewBox', '0 0 28 38')
  svg.setAttribute('class', 'kb-pin-shape')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  const body = document.createElementNS(SVG_NS, 'path')
  body.setAttribute('class', 'kb-pin-body')
  body.setAttribute('d', 'M14 36C14 36 1 22.5 1 14A13 13 0 0 1 27 14C27 22.5 14 36 14 36Z')
  svg.appendChild(body)
  if (count > 1) {
    const text = document.createElementNS(SVG_NS, 'text')
    text.setAttribute('class', 'kb-pin-count')
    text.setAttribute('x', '14')
    text.setAttribute('y', '14')
    text.setAttribute('text-anchor', 'middle')
    text.setAttribute('dominant-baseline', 'central')
    text.setAttribute('font-size', count > 99 ? '9' : count > 9 ? '11' : '13')
    text.textContent = String(count)
    svg.appendChild(text)
  } else {
    const dot = document.createElementNS(SVG_NS, 'circle')
    dot.setAttribute('class', 'kb-pin-dot')
    dot.setAttribute('cx', '14')
    dot.setAttribute('cy', '14')
    dot.setAttribute('r', '5')
    svg.appendChild(dot)
  }
  return svg
}

/** The box opens above the pin: its height away from the point when it sits above, a little when it sits beside or below. */
/** The popup's widest size, the same as --w-popup in tokens.css (MapLibre takes it as a string). */
const POPUP_MAX_WIDTH = '18rem'
const POPUP_OFFSET: Offset = {
  center: [0, 0],
  top: [0, 4], 'top-left': [0, 4], 'top-right': [0, 4], bottom: [0, -50], 'bottom-left': [0, -50], 'bottom-right': [0, -50], left: [8, -24], right: [-8, -24],
}

function closePopup(returnFocus: boolean): void {
  popup?.remove()
  popup = null
  if (returnFocus) popupFor?.focus()
  popupFor = null
}

function openPopup(pin: MapPin, el: HTMLButtonElement): void {
  if (!map || !ml) return
  closePopup(false)
  popupFor = el
  popup = new ml.Popup({ offset: POPUP_OFFSET, closeButton: true, closeOnClick: true, maxWidth: POPUP_MAX_WIDTH, className: 'kb-popup' })
    .setLngLat([pin.lng, pin.lat])
    .setDOMContent(boxFor(pin))
    .addTo(map)
  popup.on('close', () => {
    popup = null
  })
}

function drawPins(): void {
  if (!map || !ml) return
  closePopup(false)
  for (const m of markers) m.marker.remove()
  markers = []
  for (const pin of props.pins) {
    const el = document.createElement('button')
    el.type = 'button'
    el.className = 'kb-pin'
    el.appendChild(pinShape(pin.courseCount))
    el.setAttribute('aria-label', t.search.mapPinOpen(pin.courseCount))
    el.addEventListener('click', (e) => {
      e.stopPropagation()
      if (pin.courseCount > 1) {
        closePopup(false)
        emit('place', pin)
      } else {
        openPopup(pin, el)
      }
    })
    const marker = new ml.Marker({ element: el, anchor: 'bottom' }).setLngLat([pin.lng, pin.lat]).addTo(map)
    markers.push({ marker, el })
  }
}

/** Round count bubbles of a wide view; a bubble grows a little with its count. */
function drawClusters(): void {
  if (!map || !ml) return
  for (const m of clusterMarkers) m.remove()
  clusterMarkers = []
  for (const c of props.clusters ?? []) {
    const el = document.createElement('button')
    el.type = 'button'
    el.className = `kb-cluster ${c.courseCount >= 100 ? 'kb-cluster-l' : c.courseCount >= 10 ? 'kb-cluster-m' : 'kb-cluster-s'}`
    el.textContent = String(c.courseCount)
    el.setAttribute('aria-label', t.search.mapClusterOpen(c.courseCount))
    el.addEventListener('click', (e) => {
      e.stopPropagation()
      emit('pick', c)
    })
    clusterMarkers.push(new ml.Marker({ element: el }).setLngLat([c.lng, c.lat]).addTo(map))
  }
}

/** The person's position: a blue dot with a soft ring. Clicks pass through it to the pins. */
function drawMe(): void {
  meMarker?.remove()
  meMarker = null
  if (!map || !ml || !props.me) return
  const el = document.createElement('div')
  el.className = 'kb-me'
  el.setAttribute('role', 'img')
  el.setAttribute('aria-label', t.search.mapMe)
  meMarker = new ml.Marker({ element: el }).setLngLat([props.me.lng, props.me.lat]).addTo(map)
}

function applyFit(f: MapFit | null | undefined): void {
  if (!map || !f) return
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  if (f.bounds) {
    const b = f.bounds
    map.fitBounds([[b.minLng, b.minLat], [b.maxLng, b.maxLat]], { padding: FIT_PADDING, maxZoom: f.maxZoom ?? 15, duration: still ? 0 : 600 })
  } else if (f.point) {
    map.flyTo({ center: [f.point.lng, f.point.lat], zoom: f.zoom ?? 13, duration: still ? 0 : 600 })
  }
}

function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape' && popup) closePopup(true)
}

async function start(): Promise<void> {
  if (!container.value) return
  try {
    ml = await loadMapLibre()
    if (gone || !container.value) return
    map = new ml.Map({
      container: container.value,
      style: mapStyleUrl(),
      center: [props.view.lng, props.view.lat],
      zoom: props.view.zoom,
      locale: { 'NavigationControl.ZoomIn': t.search.zoomIn, 'NavigationControl.ZoomOut': t.search.zoomOut },
    })
    map.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right')
    let styled = false
    map.on('styledata', () => {
      styled = true
    })
    map.on('error', () => {
      if (!styled) emit('failed') // the style itself could not be loaded; a lost tile later is not a failure
    })
    map.on('moveend', () => {
      window.clearTimeout(moveTimer)
      moveTimer = window.setTimeout(emitBounds, MOVE_DEBOUNCE_MS)
    })
    map.on('load', () => {
      drawMe()
      drawPins()
      drawClusters()
      applyFit(props.fit)
      emitBounds()
    })
    document.addEventListener('keydown', onKey)
  } catch {
    emit('failed')
  }
}

onMounted(start)
onBeforeUnmount(() => {
  gone = true
  window.clearTimeout(moveTimer)
  document.removeEventListener('keydown', onKey)
  closePopup(false)
  for (const m of markers) m.marker.remove()
  markers = []
  for (const m of clusterMarkers) m.remove()
  clusterMarkers = []
  meMarker?.remove()
  meMarker = null
  map?.remove()
  map = null
})

watch(() => props.pins, drawPins)
watch(() => props.clusters, drawClusters)
watch(() => props.fit, applyFit)
watch(() => props.me, drawMe)
// A string, so a new but equal view object (the page recomputed it) never moves a map the person has panned.
watch(
  () => `${props.view.lat},${props.view.lng},${props.view.zoom}`,
  () => map?.jumpTo({ center: [props.view.lng, props.view.lat], zoom: props.view.zoom }),
)
</script>

<template>
  <div class="pin-wrap">
    <div ref="container" class="pin-map" role="group" :aria-label="t.search.mapLabel" data-test="map" />
    <button
      type="button"
      class="locate"
      :aria-label="t.search.mapLocate"
      :title="t.search.mapLocate"
      :aria-busy="locating === true"
      :disabled="locating === true"
      data-test="map-locate"
      @click="emit('locate')"
    >
      <span v-if="locating" class="spin" aria-hidden="true" />
      <svg v-else viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <circle cx="12" cy="12" r="7" />
        <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
        <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.pin-wrap { position: relative; }
.pin-map { width: 100%; height: var(--h-map-l); border-radius: var(--card-radius); background: var(--inset-bg); }
/* Above the map's attribution at the bottom right */
.locate {
  position: absolute; right: var(--s3); bottom: calc(var(--s3) + var(--map-attribution-h)); z-index: 2;
  width: var(--target); height: var(--target); border-radius: 50%; border: none; cursor: pointer;
  display: grid; place-items: center; background: var(--surface); color: var(--primary); box-shadow: var(--shadow-dialog);
}
.locate:hover:not(:disabled) { background: var(--inset-bg); }
.locate:focus-visible { outline: var(--ring) solid var(--focus, var(--primary)); outline-offset: var(--ring-offset); }
.locate:disabled { cursor: progress; }
.spin { width: var(--size-check); height: var(--size-check); border-radius: 50%; border: var(--ring) solid currentColor; border-right-color: transparent; animation: kb-spin 0.8s linear infinite; }
@keyframes kb-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .spin { animation-duration: 2.4s; } }
@media (max-width: 599px) { .pin-map { height: var(--h-map); } }
</style>

<!-- The pins and the box are created by MapLibre outside this component, so their styles cannot be scoped. -->
<style>
.kb-me { pointer-events: none; width: var(--size-me-dot); height: var(--size-me-dot); border-radius: 50%; background: var(--primary); border: var(--me-dot-edge) solid var(--on-primary); box-shadow: 0 0 0 var(--me-dot-halo) color-mix(in srgb, var(--primary) 25%, transparent); }
.kb-pin {
  display: block;
  width: var(--target);
  height: calc(var(--target) * 1.36);
  padding: 0;
  background: none;
  border: 0;
  cursor: pointer;
}
.kb-pin-shape { display: block; width: 100%; height: 100%; overflow: visible; }
.kb-pin-body { fill: var(--primary); stroke: var(--bg); stroke-width: 1.5; }
.kb-pin:hover .kb-pin-body { fill: var(--primary-hover); }
.kb-pin-dot { fill: var(--on-primary); }
.kb-pin-count { fill: var(--on-primary); font-family: var(--font); font-weight: var(--fw-strong); }
.kb-cluster {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  font: inherit;
  font-weight: var(--fw-strong);
  color: var(--on-primary);
  background: var(--primary);
  border: var(--s0) solid var(--bg);
  border-radius: var(--radius-pill);
  cursor: pointer;
}
.kb-cluster:hover { background: var(--primary-hover); }
.kb-cluster-s { width: var(--target); height: var(--target); }
.kb-cluster-m { width: calc(var(--target) * 1.25); height: calc(var(--target) * 1.25); }
.kb-cluster-l { width: calc(var(--target) * 1.5); height: calc(var(--target) * 1.5); }
.kb-popup .maplibregl-popup-content { background: var(--surface); color: var(--ink); border-radius: var(--radius); padding: var(--s3) var(--s4); font-family: var(--font); box-shadow: var(--shadow-dialog); }
.kb-popup .maplibregl-popup-close-button { min-width: var(--target); min-height: var(--target); font-size: var(--fs-title); color: var(--ink); }
.kb-popup.maplibregl-popup-anchor-bottom .maplibregl-popup-tip,
.kb-popup.maplibregl-popup-anchor-bottom-left .maplibregl-popup-tip,
.kb-popup.maplibregl-popup-anchor-bottom-right .maplibregl-popup-tip { border-top-color: var(--surface); }
.kb-popup.maplibregl-popup-anchor-top .maplibregl-popup-tip,
.kb-popup.maplibregl-popup-anchor-top-left .maplibregl-popup-tip,
.kb-popup.maplibregl-popup-anchor-top-right .maplibregl-popup-tip { border-bottom-color: var(--surface); }
.kb-popup.maplibregl-popup-anchor-left .maplibregl-popup-tip { border-right-color: var(--surface); }
.kb-popup.maplibregl-popup-anchor-right .maplibregl-popup-tip { border-left-color: var(--surface); }
.kb-pin-box { max-width: var(--w-col); padding-inline-end: var(--s5); }
/* About three courses high, then it scrolls; the scroll stays in the box (no page or map scroll behind it) */
.kb-pin-course { margin-bottom: var(--s3); }
.kb-pin-name { display: inline-block; min-height: var(--target); padding-block: var(--s2); font-weight: var(--fw-strong); }
.kb-pin-line { margin: 0; }
.kb-pin-price { font-weight: var(--fw-strong); }
/* Design 3.0 map (inside .d3-theme only): blue pins with a navy ring, round blue clusters, a rounded pop-up */
.d3-theme .pin-map { border-radius: var(--d3-radius-card); }
.d3-theme .kb-pin-body { fill: var(--d3-action); stroke: var(--d3-on-action); stroke-width: 2; }
.d3-theme .kb-pin:hover .kb-pin-body { fill: var(--d3-action-hover); }
.d3-theme .kb-cluster { background: var(--d3-action); color: var(--d3-on-action); border: var(--s1) solid var(--d3-on-action); font-weight: 900; box-shadow: 0 0 0 var(--s1) var(--d3-band); }
.d3-theme .kb-cluster:hover { background: var(--d3-action-hover); }
.d3-theme .kb-popup .maplibregl-popup-content { background: var(--d3-surface); color: var(--ink); border-radius: var(--d3-radius-card); padding: var(--s4) var(--s5); border-top: var(--d3-h-bar) solid var(--d3-action); }
.d3-theme .kb-popup .maplibregl-popup-close-button { color: var(--muted); border-radius: var(--radius-pill); }
.d3-theme .kb-popup .maplibregl-popup-close-button:hover { background: var(--d3-field); color: var(--ink); }
.d3-theme .kb-popup.maplibregl-popup-anchor-bottom .maplibregl-popup-tip,
.d3-theme .kb-popup.maplibregl-popup-anchor-bottom-left .maplibregl-popup-tip,
.d3-theme .kb-popup.maplibregl-popup-anchor-bottom-right .maplibregl-popup-tip { border-top-color: var(--d3-surface); }
.d3-theme .kb-popup.maplibregl-popup-anchor-top .maplibregl-popup-tip,
.d3-theme .kb-popup.maplibregl-popup-anchor-top-left .maplibregl-popup-tip,
.d3-theme .kb-popup.maplibregl-popup-anchor-top-right .maplibregl-popup-tip { border-bottom-color: var(--d3-action); }
.d3-theme .kb-pin-course + .kb-pin-course { padding-top: var(--s3); }
.d3-theme .kb-pin-name { min-height: 0; padding-block: 0 var(--s1); color: var(--ink); font-size: var(--d3-fs-row); font-weight: 900; text-decoration: none; }
.d3-theme .kb-pin-name:hover { color: var(--primary-text); }
.d3-theme .kb-pin-line { color: var(--muted); font-size: var(--fs-small); }
.d3-theme .kb-pin-price { display: inline-block; margin-top: var(--s2); padding: var(--s1) var(--s3); border-radius: var(--radius-pill); background: var(--d3-action-soft); color: var(--primary-text); font-size: var(--fs-small); font-weight: 900; }
</style>
