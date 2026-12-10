<script setup lang="ts">
/**
 * The map of the course search (docs/tabs/course-search.md section 2): MapLibre with the OpenFreeMap basemap (mapStyle.ts), one button per pin.
 *  - Each pin is a real <button> (reachable and openable with the keyboard) and opens a small box next to it.
 *  - The box is built from DOM nodes with textContent, never from HTML: names and kurum names are written by users.
 *  - The map reports the visible area (debounced) so the parent can ask the API for it.
 * The map code is loaded on demand (loadMap.ts). If it cannot start (no WebGL, no network, the style cannot load) the parent is told
 * with `failed`, and shows the list instead.
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { Map as MlMap, Marker, Popup } from 'maplibre-gl'
import { loadMapLibre } from '@/components/map/loadMap'
import { mapStyleUrl } from '@/components/map/mapStyle'
import { formatLira } from '@/format'
import { t } from '@/i18n'
import type { MapPin } from '@/api/types'
import type { Bounds, MapView } from '@/search/mapArea'

const props = defineProps<{ view: MapView; pins: MapPin[] }>()
const emit = defineEmits<{ bounds: [bounds: Bounds]; failed: [] }>()

const router = useRouter()
const container = ref<HTMLElement | null>(null)
let map: MlMap | null = null
let ml: typeof import('maplibre-gl') | null = null
let markers: { marker: Marker; el: HTMLButtonElement }[] = []
let popup: Popup | null = null
let popupFor: HTMLButtonElement | null = null
let moveTimer: number | undefined
let gone = false

const MOVE_DEBOUNCE_MS = 450
/** Courses written into one box (a pin can hold more; the rest is named in a line). */
const BOX_COURSES = 5

function emitBounds(): void {
  if (!map) return
  const b = map.getBounds()
  emit('bounds', { minLat: b.getSouth(), minLng: b.getWest(), maxLat: b.getNorth(), maxLng: b.getEast() })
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
  for (const c of pin.courses.slice(0, BOX_COURSES)) {
    const item = document.createElement('div')
    item.className = 'kb-pin-course'
    item.appendChild(link(`/courses/${c.id}`, c.name, 'kb-pin-name'))
    item.appendChild(line(c.providerName, 'kb-pin-line'))
    const price = c.free ? t.search.free : c.monthlyPrice !== null ? t.search.perMonth(formatLira(c.monthlyPrice)) : ''
    if (price) item.appendChild(line(price, 'kb-pin-line kb-pin-price'))
    box.appendChild(item)
  }
  const more = pin.courseCount - Math.min(pin.courses.length, BOX_COURSES)
  if (more > 0) box.appendChild(line(t.search.mapPopupMore(more), 'kb-pin-line'))
  return box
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
  popup = new ml.Popup({ offset: 26, closeButton: true, closeOnClick: true, maxWidth: '18rem', className: 'kb-popup' })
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
    el.textContent = String(pin.courseCount)
    el.setAttribute('aria-label', t.search.mapPinOpen(pin.courseCount))
    el.addEventListener('click', (e) => {
      e.stopPropagation()
      openPopup(pin, el)
    })
    const marker = new ml.Marker({ element: el }).setLngLat([pin.lng, pin.lat]).addTo(map)
    markers.push({ marker, el })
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
      drawPins()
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
  map?.remove()
  map = null
})

watch(() => props.pins, drawPins)
// A string, so a new but equal view object (the page recomputed it) never moves a map the person has panned.
watch(
  () => `${props.view.lat},${props.view.lng},${props.view.zoom}`,
  () => map?.jumpTo({ center: [props.view.lng, props.view.lat], zoom: props.view.zoom }),
)
</script>

<template>
  <div ref="container" class="pin-map" role="group" :aria-label="t.search.mapLabel" data-test="map" />
</template>

<style scoped>
.pin-map { width: 100%; height: 26rem; border-radius: var(--radius-card); background: var(--sunk); }
@media (max-width: 599px) { .pin-map { height: 20rem; } }
</style>

<!-- The pins and the box are created by MapLibre outside this component, so their styles cannot be scoped. -->
<style>
.kb-pin {
  min-width: var(--target);
  min-height: var(--target);
  padding: 0 var(--s2);
  font: inherit;
  font-weight: 700;
  color: var(--on-primary);
  background: var(--primary);
  border: 2px solid var(--bg);
  border-radius: var(--radius);
  cursor: pointer;
}
.kb-pin:hover { background: var(--primary-hover); }
.kb-popup .maplibregl-popup-content { background: var(--surface); color: var(--ink); border-radius: var(--radius); padding: var(--s3) var(--s4); font-family: var(--font); box-shadow: var(--shadow-dialog); }
.kb-popup .maplibregl-popup-close-button { min-width: var(--target); min-height: var(--target); font-size: 1.4rem; color: var(--ink); }
.kb-popup.maplibregl-popup-anchor-bottom .maplibregl-popup-tip,
.kb-popup.maplibregl-popup-anchor-bottom-left .maplibregl-popup-tip,
.kb-popup.maplibregl-popup-anchor-bottom-right .maplibregl-popup-tip { border-top-color: var(--surface); }
.kb-popup.maplibregl-popup-anchor-top .maplibregl-popup-tip,
.kb-popup.maplibregl-popup-anchor-top-left .maplibregl-popup-tip,
.kb-popup.maplibregl-popup-anchor-top-right .maplibregl-popup-tip { border-bottom-color: var(--surface); }
.kb-popup.maplibregl-popup-anchor-left .maplibregl-popup-tip { border-right-color: var(--surface); }
.kb-popup.maplibregl-popup-anchor-right .maplibregl-popup-tip { border-left-color: var(--surface); }
.kb-pin-box { max-width: 16rem; padding-inline-end: var(--s5); }
.kb-pin-course { margin-bottom: var(--s3); }
.kb-pin-name { display: inline-block; min-height: var(--target); padding-block: var(--s2); font-weight: 700; }
.kb-pin-line { margin: 0; }
.kb-pin-price { font-weight: 700; }
</style>
