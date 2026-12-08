<script setup lang="ts">
/**
 * The map view of the course search (docs/tabs/course-search.md section 2, API doc 18 "Courses on a map").
 *  - Asks `GET /courses/map` with the same filters (without place and sort) and the visible area, after the map stops moving.
 *  - Only venues that show their exact address have a pin; a line under the map says where the other courses are (the list).
 *  - Under the map the pinned courses are listed as links, so keyboard and screen reader users reach every course without the map.
 *  - Without a basemap address (or when the map code cannot start) there is no map: a calm note and the link to the list.
 */
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ApiError } from '@/api/client'
import { referenceApi } from '@/api/reference'
import { searchApi } from '@/api/search'
import type { CourseMapResult } from '@/api/types'
import PinMap from '@/components/search/PinMap.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import { formatLira } from '@/format'
import { errorMessage, t } from '@/i18n'
import { waitInWords } from '@/search/courseText'
import { mapFilterParams, serializeSearch } from '@/search/filters'
import type { SearchFilters } from '@/search/filters'
import { boundsKey, boundsTooLarge, boundsValid, centreOf, pinnedCourses, roundBounds, startView } from '@/search/mapArea'
import type { Bounds } from '@/search/mapArea'

const props = defineProps<{ filters: SearchFilters; tilesUrl?: string }>()

const route = useRoute()
const url = computed(() => (props.tilesUrl ?? import.meta.env.VITE_MAP_PMTILES_URL ?? '').trim())
const failed = ref(false)
const showMap = computed(() => url.value !== '' && !failed.value)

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

const bounds = ref<Bounds | null>(null)
const result = ref<CourseMapResult | null>(null)
const state = ref<'idle' | 'loading' | 'ready' | 'error' | 'large'>('idle')
const errorText = ref<string | null>(null)
let token = 0

async function load(): Promise<void> {
  if (!showMap.value || !bounds.value || props.filters.online) return
  const b = roundBounds(bounds.value)
  if (!boundsValid(b)) return
  const mine = ++token
  if (boundsTooLarge(b)) {
    result.value = null
    state.value = 'large'
    return
  }
  state.value = 'loading'
  try {
    const res = await searchApi.map(props.filters, b)
    if (mine !== token) return
    result.value = res
    state.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    errorText.value = e instanceof ApiError && e.status === 429 ? t.search.rateLimited(waitInWords(e.retryAfter)) : errorMessage(e)
    state.value = 'error'
  }
}

watch(
  () => JSON.stringify([bounds.value && boundsKey(roundBounds(bounds.value)), mapFilterParams(props.filters), showMap.value]),
  () => void load(),
)

const pins = computed(() => result.value?.pins ?? [])
const list = computed(() => pinnedCourses(pins.value))
const monthly = (v: number | null, free: boolean): string => (free ? t.search.free : v !== null ? t.search.perMonth(formatLira(v)) : '')

const status = computed(() => {
  if (state.value === 'loading') return t.search.mapLoading
  if (state.value === 'large') return hasPlace.value ? t.search.mapZoomIn : t.search.mapChoosePlace
  if (state.value === 'ready' && result.value) {
    if (result.value.pins.length === 0) return t.search.mapNone
    return t.search.mapCounts(result.value.courseCount, result.value.pinCount)
  }
  return ''
})
</script>

<template>
  <section class="map-area" data-test="search-map">
    <p v-if="filters.online" class="note" data-test="map-online-note">{{ t.search.mapOnlineNote }}</p>

    <div v-if="!showMap" class="fallback" data-test="map-fallback">
      <p>{{ failed ? t.search.mapFailed : t.search.mapNoBasemap }}</p>
      <RouterLink :to="listLink" class="btn secondary" data-test="map-to-list">{{ t.search.mapGoToList }}</RouterLink>
    </div>

    <template v-else>
      <PinMap :tiles-url="url" :view="view" :pins="pins" @bounds="bounds = $event" @failed="failed = true" />
      <p class="status" role="status" data-test="map-status">{{ status }}</p>
      <p v-if="result?.truncated" class="alert warning" data-test="map-truncated">{{ t.search.mapTruncated }}</p>
      <ErrorState v-if="state === 'error'" :message="errorText" @retry="load" />
    </template>

    <p class="muted attribution" data-test="attribution">{{ t.provider.attribution }}</p>
    <p class="hidden-note" data-test="map-hidden-note">
      {{ t.search.mapHiddenNote }} <RouterLink :to="listLink" data-test="map-see-list">{{ t.search.mapSeeList }}</RouterLink>
    </p>

    <section v-if="list.items.length" class="pinned" aria-labelledby="pinned-title">
      <h2 id="pinned-title">{{ t.search.mapListTitle }}</h2>
      <ul class="rows">
        <li v-for="c in list.items" :key="`${c.pinIndex}-${c.id}`" class="pinrow" data-test="pinned-course">
          <RouterLink :to="`/courses/${c.id}`" class="name">{{ c.name }}</RouterLink>
          <span class="muted">{{ c.providerName }}</span>
          <span v-if="monthly(c.monthlyPrice, c.free)">{{ monthly(c.monthlyPrice, c.free) }}</span>
        </li>
      </ul>
      <p v-if="list.more > 0" class="muted">{{ t.search.mapListMore(list.more) }}</p>
    </section>
  </section>
</template>

<style scoped>
.map-area { min-width: 0; }
.note { margin: 0 0 var(--s3); }
.fallback { padding: var(--s4); background: var(--sunk); border-radius: var(--radius); margin-bottom: var(--s3); }
.fallback p { margin: 0 0 var(--s3); }
.status { margin: var(--s2) 0; min-height: 1.5em; }
.attribution { margin: var(--s1) 0 var(--s2); }
.hidden-note { margin: 0 0 var(--s5); }
.rows { list-style: none; margin: 0; padding: 0; }
.pinrow { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--s4); border-bottom: 1px solid var(--line); }
.name { display: inline-flex; align-items: center; min-height: var(--target); font-weight: 700; }
</style>
