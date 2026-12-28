<script setup lang="ts">
/**
 * A read-only map of one or more venues on a public page (a course page, a kurum page). The same MapLibre code and the same OpenFreeMap
 * basemap as the search map and the location form (loadMap.ts, mapStyle.ts); no pin dragging, no popup, only the zoom buttons.
 * A click on a pin (or Enter on it) opens the way there in Google Maps, in a new tab; the page has the same as a "Yol tarifi" link next to the address.
 * Only exact points are given here: a venue that shows only its district has no point on the page (API doc 04), so it is never drawn.
 * When the map cannot start (no WebGL, no network, the style does not load), nothing is shown at all (the address text on the page says the same).
 * `title` is the heading above the map (it sits above the map, never inside it); the page decides where this block goes.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { Map as MlMap, Marker } from 'maplibre-gl'
import { t } from '@/i18n'
import { directionsUrl } from './directions'
import { loadMapLibre } from './loadMap'
import { mapStyleUrl } from './mapStyle'

export interface VenuePoint {
  lat: number
  lng: number
  label?: string | null
}

const props = defineProps<{
  points: VenuePoint[]
  title: string
}>()

const failed = ref(false)
const showMap = computed(() => !failed.value && props.points.length > 0)

const container = ref<HTMLElement | null>(null)
let map: MlMap | null = null
let markers: Marker[] = []
let gone = false

async function start(): Promise<void> {
  if (!showMap.value || !container.value) return
  try {
    const ml = await loadMapLibre()
    if (gone || !container.value) return
    const first = props.points[0]
    if (!first) return
    map = new ml.Map({
      container: container.value,
      style: mapStyleUrl(),
      center: [first.lng, first.lat],
      zoom: 15,
      locale: { 'NavigationControl.ZoomIn': t.search.zoomIn, 'NavigationControl.ZoomOut': t.search.zoomOut },
    })
    map.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right')
    let styled = false
    map.on('styledata', () => {
      styled = true
    })
    map.on('error', () => {
      if (!styled) failed.value = true // the style itself could not be loaded; a lost tile later is not a failure
    })
    for (const p of props.points) {
      const marker = new ml.Marker()
      const el = marker.getElement()
      const open = (): void => void window.open(directionsUrl(p.lat, p.lng), '_blank', 'noopener,noreferrer')
      el.classList.add('venue-pin')
      el.setAttribute('role', 'link')
      el.setAttribute('tabindex', '0')
      el.setAttribute('title', t.visit.directions)
      el.setAttribute('aria-label', t.visit.directionsTo(p.label || t.provider.locations.pinLabel))
      el.addEventListener('click', open)
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') open()
      })
      marker.setLngLat([p.lng, p.lat]).addTo(map)
      markers.push(marker)
    }
    if (props.points.length > 1) {
      const b = new ml.LngLatBounds([first.lng, first.lat], [first.lng, first.lat])
      for (const p of props.points) b.extend([p.lng, p.lat])
      map.fitBounds(b, { padding: 40, maxZoom: 15, duration: 0 })
    }
  } catch {
    failed.value = true // no WebGL, no network: the page simply has no map
  }
}

onMounted(start)
onBeforeUnmount(() => {
  gone = true
  for (const m of markers) m.remove()
  markers = []
  map?.remove()
  map = null
})
</script>

<template>
  <section v-if="showMap" class="venue-map" aria-labelledby="venue-map-title" data-test="venue-map">
    <h2 id="venue-map-title">{{ title }}</h2>
    <div ref="container" class="map" role="group" :aria-label="title" data-test="map" />
  </section>
</template>

<style scoped>
.venue-map { margin-bottom: var(--s4); }
.venue-map h2 { margin-bottom: var(--s3); }
.map { width: 100%; height: var(--h-map); border-radius: var(--card-radius); background: var(--inset-bg); overflow: hidden; }
.map :deep(.venue-pin) { cursor: pointer; }
.map :deep(.venue-pin:focus-visible) { outline: var(--ring) solid var(--focus); outline-offset: var(--ring-offset); }
</style>
