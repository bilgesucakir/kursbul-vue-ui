<script setup lang="ts">
/**
 * The pin of a location on a map (docs/tabs/panel-provider.md section 2, API doc 02 "Venue form flow").
 *  - MapLibre with the OpenFreeMap basemap (mapStyle.ts; no key, no file of our own).
 *  - The pin can be dragged, or the map clicked. "Pini kaldır" sits above the map, on the right.
 *  - When the map cannot load (no WebGL, no network, the style does not load), no broken map is shown:
 *    the coordinates are shown as text with a short note, and saving works the same.
 * Text only: labels and notes are set as text or attributes, never as HTML. "© OpenStreetMap contributors" is always visible.
 * The map code is loaded on demand (loadMap.ts), and this component itself is loaded lazily by its parent.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Map as MlMap, Marker } from 'maplibre-gl'
import { t } from '@/i18n'
import { TURKEY_CENTER } from '@/panel/locationForm'
import { loadMapLibre } from './loadMap'
import { mapStyleUrl } from './mapStyle'
import { DEFAULT_RADIUS_M, RAIL_RADIUS_M, stopsFromFeatures } from './nearbyStops'
import type { PoiFeature, StopsAroundResult } from './nearbyStops'

export interface LatLng {
  lat: number
  lng: number
}

const props = defineProps<{
  modelValue: LatLng | null
  /** Where the map starts when there is no pin yet: the district centre. */
  center?: LatLng | null
}>()
const emit = defineEmits<{ 'update:modelValue': [pin: LatLng | null] }>()

const failed = ref(false)
const showMap = computed(() => !failed.value)

const container = ref<HTMLElement | null>(null)
let map: MlMap | null = null
let marker: Marker | null = null
let ml: typeof import('maplibre-gl') | null = null
let gone = false

const round = (n: number): number => Math.round(n * 1e6) / 1e6

function setPin(pin: LatLng | null): void {
  emit('update:modelValue', pin ? { lat: round(pin.lat), lng: round(pin.lng) } : null)
}

function showMarker(pin: LatLng | null): void {
  if (!map || !ml) return
  if (!pin) {
    marker?.remove()
    marker = null
    return
  }
  if (!marker) {
    marker = new ml.Marker({ draggable: true })
    const el = marker.getElement()
    el.setAttribute('role', 'img')
    el.setAttribute('aria-label', t.provider.locations.pinLabel)
    marker.on('dragend', () => {
      const p = marker?.getLngLat()
      if (p) setPin({ lat: p.lat, lng: p.lng })
    })
    marker.setLngLat([pin.lng, pin.lat]).addTo(map)
    return
  }
  const at = marker.getLngLat()
  if (round(at.lat) !== round(pin.lat) || round(at.lng) !== round(pin.lng)) marker.setLngLat([pin.lng, pin.lat])
}

async function start(): Promise<void> {
  if (!showMap.value || !container.value) return
  try {
    ml = await loadMapLibre()
    if (gone || !container.value) return
    const first = props.modelValue ?? props.center ?? TURKEY_CENTER
    map = new ml.Map({
      container: container.value,
      style: mapStyleUrl(),
      center: [first.lng, first.lat],
      zoom: props.modelValue ? 16 : props.center ? 12 : 5,
      locale: { 'NavigationControl.ZoomIn': t.provider.locations.zoomIn, 'NavigationControl.ZoomOut': t.provider.locations.zoomOut },
    })
    map.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right')
    let styled = false
    map.on('styledata', () => {
      styled = true
    })
    map.on('error', () => {
      if (!styled) failed.value = true // the style itself could not be loaded; a lost tile later is not a failure
    })
    map.on('click', (e) => setPin({ lat: e.lngLat.lat, lng: e.lngLat.lng }))
    showMarker(props.modelValue)
  } catch {
    failed.value = true // no WebGL, no network: fall back to the coordinates as text
  }
}

onMounted(start)
onBeforeUnmount(() => {
  gone = true
  marker?.remove()
  map?.remove()
  marker = null
  map = null
})

watch(
  () => props.modelValue,
  (pin) => {
    showMarker(pin)
    if (pin && map) map.easeTo({ center: [pin.lng, pin.lat], zoom: Math.max(map.getZoom(), 15), duration: 300 })
  },
)
watch(
  () => props.center,
  (c) => {
    if (c && map && !props.modelValue) map.jumpTo({ center: [c.lng, c.lat], zoom: 12 })
  },
)


const TILE_ZOOM = 14

function whenIdle(m: MlMap, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(done, ms)
    function done(): void {
      clearTimeout(timer)
      m.off('idle', done)
      resolve()
    }
    m.once('idle', done)
  })
}

/**
 * Named stops near the current pin, read from the vector tiles the map has loaded (OpenMapTiles layer "poi"; nearbyStops.ts).
 * No request of our own: if the tiles around the pin are not loaded at zoom 14 or more, the camera is moved there for a moment
 * (and put back) so the map loads them.
 */
async function stopsAround(radiusM = DEFAULT_RADIUS_M): Promise<StopsAroundResult> {
  const pin = props.modelValue
  if (!pin) return { ok: false, reason: 'no-pin' }
  const m = map
  if (failed.value || !m || gone) return { ok: false, reason: 'map' }
  try {
    // The tiles must cover the wider rail radius as well
    const dLat = Math.max(radiusM, RAIL_RADIUS_M) / 111_320
    const dLng = dLat / Math.max(0.2, Math.cos((pin.lat * Math.PI) / 180))
    const b = m.getBounds()
    const covered = m.getZoom() >= TILE_ZOOM && m.getZoom() <= 15.5 && b.contains([pin.lng - dLng, pin.lat - dLat]) && b.contains([pin.lng + dLng, pin.lat + dLat])
    let before: { center: [number, number]; zoom: number } | null = null
    if (!covered) {
      const c = m.getCenter()
      before = { center: [c.lng, c.lat], zoom: m.getZoom() }
      m.jumpTo({ center: [pin.lng, pin.lat], zoom: TILE_ZOOM })
    }
    if (before || !m.areTilesLoaded()) await whenIdle(m, 8000)
    if (gone) return { ok: false, reason: 'map' }
    const features = m.querySourceFeatures('openmaptiles', { sourceLayer: 'poi' }) as unknown as PoiFeature[]
    if (before) m.jumpTo({ center: before.center, zoom: before.zoom })
    return { ok: true, stops: stopsFromFeatures(features, pin, radiusM) }
  } catch {
    return { ok: false, reason: 'map' }
  }
}

defineExpose({ stopsAround })

const coords = computed(() =>
  props.modelValue ? t.provider.locations.coordinates(props.modelValue.lat.toFixed(5), props.modelValue.lng.toFixed(5)) : t.provider.locations.noPinYet,
)
</script>

<template>
  <div class="map-picker">
    <div class="map-top">
      <p class="coords" aria-live="polite" data-test="coords">{{ coords }}</p>
      <button v-if="modelValue" type="button" class="btn quiet" data-test="remove-pin" @click="setPin(null)">{{ t.provider.locations.removePin }}</button>
    </div>
    <div v-if="showMap" ref="container" class="map" role="group" :aria-label="t.provider.locations.mapLabel" data-test="map" />
    <div v-else class="fallback" data-test="map-fallback">
      <p>{{ t.provider.locations.mapLoadFailed }}</p>
    </div>

    <p v-if="!modelValue" class="muted">{{ t.provider.locations.pinHint }}</p>

  </div>
</template>

<style scoped>
.map { width: 100%; height: var(--h-map-l); border-radius: var(--card-radius); background: var(--inset-bg); overflow: hidden; }
.fallback { padding: var(--s3) var(--s4); background: var(--inset-bg); border-radius: var(--card-radius); }
.fallback p { margin: 0; }
.coords { margin: 0; font-weight: var(--fw-label); font-variant-numeric: tabular-nums; }
.map-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s1) var(--s3); margin-bottom: var(--s2); }
@media (max-width: 599px) { .map { height: var(--h-map); } }
</style>
