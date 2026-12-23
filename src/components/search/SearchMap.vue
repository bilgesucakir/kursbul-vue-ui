<script setup lang="ts">
/**
 * The map view of the course search (docs/tabs/course-search.md section 2, API doc 18 "Courses on a map").
 *  - A view up to 1.5 x 2.0 degrees: `GET /courses/map` with the same filters (without place and sort) and the visible area, after the map stops moving. Pins.
 *  - A wider view: `GET /courses/map/clusters` with the area and the zoom. Round count bubbles; a click zooms to that group.
 *  - Opening the map with no place chosen: the clusters of everywhere, and the map fits to them (so it opens where the courses are).
 *  - Only venues that show their exact address have a pin; the courses of the pins are also listed as links under the map (keyboard and screen readers).
 *  - When the map cannot start (no WebGL, no network, the basemap style does not load) there is no map: a calm note and the link to the list.
 */
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ApiError } from '@/api/client'
import { referenceApi } from '@/api/reference'
import { searchApi } from '@/api/search'
import type { CourseClusterResult, CourseMapResult, MapCluster, MapPin } from '@/api/types'
import PinMap from '@/components/search/PinMap.vue'
import type { MapFit } from '@/components/search/PinMap.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import { formatLira } from '@/format'
import { errorMessage, t } from '@/i18n'
import { waitInWords } from '@/search/courseText'
import { mapFilterParams, onlineOnly, serializeSearch } from '@/search/filters'
import type { SearchFilters } from '@/search/filters'
import {
  CLUSTER_POINT_ZOOM, ENTRY_ZOOM, boundsKey, boundsTooLarge, boundsValid, centreOf, clustersBounds, pinnedCourses, pinsBounds, roundBounds, startView,
} from '@/search/mapArea'
import type { Bounds } from '@/search/mapArea'

const props = defineProps<{ filters: SearchFilters }>()

const route = useRoute()
const failed = ref(false)
const showMap = computed(() => !failed.value)

const hasPlace = computed(() => props.filters.lat !== undefined || props.filters.cityId !== undefined)
const listLink = computed(() => ({ path: route.path, query: serializeSearch({ filters: props.filters, view: 'list', page: 1 }) }))

// Where the map starts: the point, or the district (or the middle of the districts of the city)
const centre = ref<{ lat: number; lng: number } | null>(null)
let centreToken = 0
watch(
  () => [props.filters.cityId, props.filters.districtId] as const,
  async ([cityId, districtId]) => {
    const mine = ++centreToken
    centre.value = null
    if (cityId === undefined) return
    try {
      const districts = await referenceApi.districts(cityId)
      if (mine !== centreToken) return
      const points = districts.filter((d) => districtId === undefined || d.id === districtId).flatMap((d) => (d.centroid ? [d.centroid] : []))
      centre.value = centreOf(points)
    } catch {
      // the map then starts on all of Turkey
    }
  },
  { immediate: true },
)
const view = computed(() => startView(props.filters, centre.value))

// ---- "Konumumu bul": the browser asks once; the position is only shown on the map (a dot) and the map flies there ----
const me = ref<{ lat: number; lng: number } | null>(null)
const locating = ref(false)
const locateNote = ref<string | null>(null)
let noteTimer: number | undefined
const ME_ZOOM = 12.5

function note(text: string): void {
  locateNote.value = text
  window.clearTimeout(noteTimer)
  noteTimer = window.setTimeout(() => (locateNote.value = null), 6000)
}

function locate(): void {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    note(t.search.mapLocateUnsupported)
    return
  }
  locating.value = true
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      locating.value = false
      locateNote.value = null
      me.value = { lat: pos.coords.latitude, lng: pos.coords.longitude }
      fit.value = { id: ++fitId, point: me.value, zoom: ME_ZOOM }
    },
    (err) => {
      locating.value = false
      note(err.code === 1 ? t.search.mapLocateDenied : t.search.mapLocateFailed)
    },
    { enableHighAccuracy: false, maximumAge: 5 * 60_000, timeout: 15_000 },
  )
}

const bounds = ref<Bounds | null>(null)
const zoom = ref<number>(ENTRY_ZOOM)
const result = ref<CourseMapResult | null>(null)
const clusterResult = ref<CourseClusterResult | null>(null)
const state = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
const errorText = ref<string | null>(null)
const fit = ref<MapFit | null>(null)
let token = 0
let fitId = 0
/** The first view with no place chosen asks for everywhere and fits to the answer; until that is done the normal load waits. */
let opening: 'waiting' | 'running' | 'done' = 'waiting'
/** The place and filters the map was last fitted to (the pins of a chosen place are fitted once, not at every pan). */
let fittedFor = ''

const filterKey = (): string => JSON.stringify(mapFilterParams(props.filters))
const placeKey = (): string => `${filterKey()}|${props.filters.cityId ?? ''}|${props.filters.districtId ?? ''}|${props.filters.lat ?? ''}|${props.filters.lng ?? ''}`

function fitTo(b: Bounds, maxZoom: number): void {
  fit.value = { id: ++fitId, bounds: b, maxZoom }
}

function fail(e: unknown): void {
  errorText.value = e instanceof ApiError && e.status === 429 ? t.search.rateLimited(waitInWords(e.retryAfter)) : errorMessage(e)
  state.value = 'error'
}

/** After the first answer for a chosen place: show all its pins when they sit in a small part of the view. */
function fitToPins(res: CourseMapResult, view: Bounds): void {
  if (!hasPlace.value || fittedFor === placeKey() || res.pins.length < 2) return
  fittedFor = placeKey()
  const p = pinsBounds(res.pins)
  if (!p) return
  const small = p.maxLat - p.minLat < (view.maxLat - view.minLat) / 2 && p.maxLng - p.minLng < (view.maxLng - view.minLng) / 2
  if (small) fitTo(p, 15)
}

async function load(): Promise<void> {
  if (!showMap.value || !bounds.value || onlineOnly(props.filters) || opening !== 'done') return
  const b = roundBounds(bounds.value)
  if (!boundsValid(b)) return
  const mine = ++token
  state.value = 'loading'
  try {
    if (boundsTooLarge(b)) {
      const res = await searchApi.clusters(props.filters, b, Math.round(zoom.value))
      if (mine !== token) return
      clusterResult.value = res
      result.value = null
    } else {
      const res = await searchApi.map(props.filters, b)
      if (mine !== token) return
      result.value = res
      clusterResult.value = null
      fitToPins(res, b)
    }
    state.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    fail(e)
  }
}

/** The map opens with no place: ask for the clusters of everywhere and fit to all of them (if there are none, the Turkey view stays). */
async function open(): Promise<void> {
  opening = 'running'
  const mine = ++token
  const key = filterKey()
  let fitted = false
  state.value = 'loading'
  try {
    const res = await searchApi.clusters(props.filters, null, ENTRY_ZOOM)
    if (mine !== token) return
    clusterResult.value = res
    result.value = null
    state.value = 'ready'
    const all = clustersBounds(res.clusters)
    if (all) {
      fitTo(all, CLUSTER_POINT_ZOOM)
      fitted = true
    }
  } catch (e) {
    if (mine !== token) return
    fail(e)
  } finally {
    opening = 'done'
  }
  // the filters changed while the first answer was on its way, or the map is already small and will not move: ask the normal way
  if (key !== filterKey() || (!fitted && bounds.value && !boundsTooLarge(roundBounds(bounds.value)))) void load()
}

function onBounds(b: Bounds, z?: number): void {
  bounds.value = b
  zoom.value = z ?? zoom.value
  if (opening === 'waiting') {
    if (!hasPlace.value && !onlineOnly(props.filters)) void open()
    else opening = 'done'
  }
}

/** A bubble was pressed: zoom to the courses it holds. */
function pickCluster(c: MapCluster): void {
  if (c.minLat === c.maxLat && c.minLng === c.maxLng) fit.value = { id: ++fitId, point: { lat: c.lat, lng: c.lng }, zoom: CLUSTER_POINT_ZOOM }
  else fitTo({ minLat: c.minLat, minLng: c.minLng, maxLat: c.maxLat, maxLng: c.maxLng }, CLUSTER_POINT_ZOOM + 2)
}

watch(
  () => JSON.stringify([bounds.value && boundsKey(roundBounds(bounds.value)), Math.round(zoom.value), mapFilterParams(props.filters), showMap.value]),
  () => void load(),
)

const pins = computed(() => result.value?.pins ?? [])
const clusters = computed(() => clusterResult.value?.clusters ?? [])
// A pin of several courses narrows the list under the map to that place (owner 2026-12-23); new pins without it clear the choice
const place = ref<MapPin | null>(null)
const listTop = ref<HTMLElement | null>(null)
watch(pins, (now) => {
  if (place.value && !now.some((p) => p.lat === place.value?.lat && p.lng === place.value?.lng)) place.value = null
})
function pickPlace(pin: MapPin): void {
  place.value = pin
  listTop.value?.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
}
const list = computed(() => pinnedCourses(place.value ? [place.value] : pins.value))
/** Courses of the chosen place the API did not send. */
const placeMore = computed(() => (place.value ? place.value.courseCount - place.value.courses.length : 0))
const monthly = (v: number | null, free: boolean): string => (free ? t.search.free : v !== null ? t.search.perMonth(formatLira(v)) : '')
const truncated = computed(() => (result.value ?? clusterResult.value)?.truncated === true)

const status = computed(() => {
  if (state.value === 'loading') return t.search.mapLoading
  if (state.value !== 'ready') return ''
  if (clusterResult.value) {
    return clusterResult.value.clusters.length === 0 ? t.search.mapNone : t.search.mapCounts(clusterResult.value.courseCount, clusterResult.value.venueCount)
  }
  if (result.value) return result.value.pins.length === 0 ? t.search.mapNone : t.search.mapCounts(result.value.courseCount, result.value.pinCount)
  return ''
})
</script>

<template>
  <section class="map-area" data-test="search-map">
    <p v-if="onlineOnly(filters)" class="note" data-test="map-online-note">{{ t.search.mapOnlineNote }}</p>

    <div v-if="!showMap" class="fallback" data-test="map-fallback">
      <p>{{ failed ? t.search.mapFailed : t.search.mapNoBasemap }}</p>
      <RouterLink :to="listLink" class="btn secondary" data-test="map-to-list">{{ t.search.mapGoToList }}</RouterLink>
    </div>

    <template v-else>
      <PinMap
        :view="view"
        :pins="pins"
        :clusters="clusters"
        :fit="fit"
        :me="me"
        :locating="locating"
        @bounds="onBounds"
        @pick="pickCluster"
        @failed="failed = true"
        @locate="locate"
        @place="pickPlace"
      />
      <p v-if="locateNote" class="alert warning" role="alert" data-test="map-locate-note">{{ locateNote }}</p>
      <p class="status" role="status" data-test="map-status">{{ status }}</p>
      <p v-if="truncated" class="alert warning" data-test="map-truncated">{{ t.search.mapTruncated }}</p>
      <ErrorState v-if="state === 'error'" :message="errorText" @retry="load" />
    </template>

    <section v-if="list.items.length" ref="listTop" class="pinned" aria-labelledby="pinned-title">
      <div class="pinned-head">
        <h2 id="pinned-title">{{ place ? t.search.mapPlaceTitle(place.courseCount) : t.search.mapListTitle }}</h2>
        <button v-if="place" type="button" class="btn secondary small" data-test="map-place-clear" @click="place = null">{{ t.search.mapPlaceClear }}</button>
      </div>
      <ul class="rows plain pinlist">
        <li v-for="c in list.items" :key="`${c.pinIndex}-${c.id}`" class="pinrow" data-test="pinned-course">
          <RouterLink :to="`/courses/${c.id}`" class="name">{{ c.name }}</RouterLink>
          <span class="muted">{{ c.providerName }}</span>
          <span v-if="monthly(c.monthlyPrice, c.free)">{{ monthly(c.monthlyPrice, c.free) }}</span>
        </li>
      </ul>
      <p v-if="placeMore > 0" class="muted">{{ t.search.mapPlaceMore(placeMore) }}</p>
      <p v-else-if="!place && list.more > 0" class="muted">{{ t.search.mapListMore(list.more) }}</p>
    </section>
  </section>
</template>

<style scoped>
.map-area { min-width: 0; }
.note { margin: 0 0 var(--s3); }
.fallback { padding: var(--s4); background: var(--sunk); border-radius: var(--radius); margin-bottom: var(--s3); }
.fallback p { margin: 0 0 var(--s3); }
.status { margin: var(--s2) 0; min-height: 1.5em; }
.rows { list-style: none; margin: 0; padding: 0; }
.pinrow { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--s4); }
/* the list under the map: one card, rows close together (owner, 2026-12-18) */
.pinlist { display: grid; gap: 0; padding: var(--s2); background: var(--card-bg); border-radius: var(--card-radius); }
.pinlist > .pinrow { padding: var(--s2) var(--s3); border-radius: var(--radius); }
.pinlist > .pinrow:hover { background: var(--sunk); }
.name { display: inline-flex; align-items: center; min-height: var(--target); font-weight: var(--fw-strong); }
/* Design 3.0 (inside .d3-theme only; owner 2026-12-18 "apply the theme into the map part") */
.d3-theme .status { display: inline-flex; align-items: center; min-height: var(--d3-h-seg); margin: var(--s3) 0; padding-inline: var(--s4); border-radius: var(--radius-pill); background: var(--d3-action-soft); color: var(--primary-text); font-weight: 800; }
.d3-theme .status:empty { display: none; }
.d3-theme .pinned { margin-top: var(--s4); }
.d3-theme .pinned-head { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); flex-wrap: wrap; margin: 0 0 var(--s4); }
.d3-theme .pinned h2 { display: flex; align-items: center; gap: var(--s3); margin: 0; font-size: var(--d3-fs-h2); font-weight: 900; }
.d3-theme .pinned h2::before { content: ''; width: var(--s2); height: 1.3em; border-radius: var(--s1); background: var(--d3-type-education); }
.d3-theme .pinlist { gap: var(--s2); padding: 0; background: none; border-radius: 0; }
.d3-theme .pinlist > .pinrow { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 0 var(--s4); padding: var(--s3) var(--s4); background: var(--d3-field); border-radius: var(--d3-radius-control); }
.d3-theme .pinlist > .pinrow:hover { background: var(--d3-action-soft); }
.d3-theme .pinrow .name { grid-column: 1; min-height: 0; color: var(--ink); font-size: var(--d3-fs-row); font-weight: 900; text-decoration: none; }
.d3-theme .pinrow .name:hover { color: var(--primary-text); }
.d3-theme .pinrow .muted { grid-column: 1; font-size: var(--fs-small); }
.d3-theme .pinrow > span:last-child:not(.muted) { grid-column: 2; grid-row: 1 / span 2; font-weight: 900; white-space: nowrap; }
</style>
