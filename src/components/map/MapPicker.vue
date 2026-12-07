<script setup lang="ts">
/**
 * The pin of a location on a map (docs/tabs/panel-provider.md section 2, API doc 02 "Venue form flow").
 *  - MapLibre with our own OpenStreetMap basemap (one PMTiles file; the address comes from VITE_MAP_PMTILES_URL).
 *  - The pin can be dragged, or the map clicked, or moved with the four buttons (keyboard users cannot drag).
 *  - When no basemap address is set (true until the file is on our storage) or the map cannot load, no broken map is shown:
 *    the coordinates are shown as text with a short note, and saving works the same.
 * Text only: labels and notes are set as text or attributes, never as HTML. "© OpenStreetMap contributors" is always visible.
 * The map code is loaded on demand (loadMap.ts), and this component itself is loaded lazily by its parent.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Map as MlMap, Marker } from 'maplibre-gl'
import { t } from '@/i18n'
import { nudge, TURKEY_CENTER } from '@/panel/locationForm'
import { buildStyle, readMapColors } from './basemapStyle'
import { loadMapLibre } from './loadMap'

export interface LatLng {
  lat: number
  lng: number
}

const props = defineProps<{
  modelValue: LatLng | null
  /** Where the map starts when there is no pin yet: the district centre. */
  center?: LatLng | null
  /** The PMTiles file address. Left out: VITE_MAP_PMTILES_URL. An empty string means "no map yet". */
  tilesUrl?: string
}>()
const emit = defineEmits<{ 'update:modelValue': [pin: LatLng | null] }>()

const url = computed(() => (props.tilesUrl ?? import.meta.env.VITE_MAP_PMTILES_URL ?? '').trim())
const failed = ref(false)
const showMap = computed(() => url.value !== '' && !failed.value)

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
      style: buildStyle(url.value, readMapColors()),
      center: [first.lng, first.lat],
      zoom: props.modelValue ? 16 : props.center ? 12 : 5,
      attributionControl: false, // our own always-visible line below the map
      locale: { 'NavigationControl.ZoomIn': t.provider.locations.zoomIn, 'NavigationControl.ZoomOut': t.provider.locations.zoomOut },
    })
    map.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right')
    map.on('click', (e) => setPin({ lat: e.lngLat.lat, lng: e.lngLat.lng }))
    showMarker(props.modelValue)
  } catch {
    failed.value = true // no basemap file, no WebGL, no network: fall back to the coordinates as text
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

function move(dLat: number, dLng: number): void {
  if (props.modelValue) setPin(nudge(props.modelValue, dLat, dLng))
}
const STEP = 0.0002 // about 20 m

const coords = computed(() =>
  props.modelValue ? t.provider.locations.coordinates(props.modelValue.lat.toFixed(5), props.modelValue.lng.toFixed(5)) : t.provider.locations.noPinYet,
)
</script>

<template>
  <div class="map-picker">
    <div v-if="showMap" ref="container" class="map" role="group" :aria-label="t.provider.locations.mapLabel" data-test="map" />
    <div v-else class="fallback" data-test="map-fallback">
      <p>{{ failed ? t.provider.locations.mapLoadFailed : t.provider.locations.mapLater }}</p>
    </div>

    <p class="muted attribution" data-test="attribution">{{ t.provider.attribution }}</p>
    <p class="coords" aria-live="polite" data-test="coords">{{ coords }}</p>
    <p v-if="!modelValue" class="muted">{{ t.provider.locations.pinHint }}</p>

    <fieldset v-if="modelValue && showMap" class="nudge">
      <legend>{{ t.provider.locations.nudge }}</legend>
      <div class="btn-row">
        <button type="button" class="btn secondary small" @click="move(STEP, 0)">{{ t.provider.locations.nudgeNorth }}</button>
        <button type="button" class="btn secondary small" @click="move(-STEP, 0)">{{ t.provider.locations.nudgeSouth }}</button>
        <button type="button" class="btn secondary small" @click="move(0, -STEP)">{{ t.provider.locations.nudgeWest }}</button>
        <button type="button" class="btn secondary small" @click="move(0, STEP)">{{ t.provider.locations.nudgeEast }}</button>
      </div>
    </fieldset>
    <button v-if="modelValue" type="button" class="btn quiet small" @click="setPin(null)">{{ t.provider.locations.removePin }}</button>
  </div>
</template>

<style scoped>
.map { width: 100%; height: 22rem; border: 1px solid var(--control); border-radius: var(--radius); background: var(--sunk); }
.fallback { padding: var(--s3) var(--s4); background: var(--sunk); border-radius: var(--radius); }
.fallback p { margin: 0; }
.attribution { margin: var(--s1) 0 0; }
.coords { margin: var(--s2) 0; font-weight: 600; font-variant-numeric: tabular-nums; }
.nudge { border: 0; padding: 0; margin: 0 0 var(--s2); }
.nudge legend { padding: 0; font-size: var(--fs-small); color: var(--muted); margin-bottom: var(--s1); }
@media (max-width: 599px) { .map { height: 16rem; } }
</style>
