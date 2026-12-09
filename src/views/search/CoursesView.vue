<script setup lang="ts">
/**
 * Kurs ara (docs/tabs/course-search.md, API doc 18): open to everyone. Text, place, the side-panel filters, sort, the list / map switch
 * and the page all live in the address (?types=SPORTS&districtId=12&page=2), so back and shared links work; a bad value in the
 * address is ignored. The address is the only state: every control writes to it, and the results follow it.
 */
import { computed, defineAsyncComponent, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { accountApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import { referenceApi } from '@/api/reference'
import { searchApi } from '@/api/search'
import type { CourseCard, District, City, Neighborhood, Paged } from '@/api/types'
import ActiveFilters from '@/components/search/ActiveFilters.vue'
import CourseRow from '@/components/search/CourseRow.vue'
import SearchFilterPanel from '@/components/search/SearchFilterPanel.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { session } from '@/auth/session'
import { useNotice } from '@/composables/useNotice'
import { usePageTitle } from '@/composables/usePageTitle'
import { useSaveSide } from '@/composables/useSaveSide'
import { errorMessage, t } from '@/i18n'
import { waitInWords } from '@/search/courseText'
import {
  DEFAULT_RADIUS,
  MAX_QUERY_LENGTH,
  RADIUS_STEPS,
  activeFilterCount,
  availableSorts,
  clearPanelFilters,
  effectiveSort,
  parseSearchQuery,
  serializeSearch,
  widerRadius,
  withCity,
  withDistrict,
  withDelivery,
  withPoint,
  withValue,
  withoutPoint,
  deliveryOf,
} from '@/search/filters'
import type { Delivery, SearchFilters, SearchView } from '@/search/filters'

const DELIVERIES: readonly Delivery[] = ['ANY', 'IN_PERSON', 'ONLINE']

// The map code is its own chunk: nobody who stays on the list downloads it.
const SearchMap = defineAsyncComponent(() => import('@/components/search/SearchMap.vue'))

const route = useRoute()
const router = useRouter()
const { notice, show, clear } = useNotice()
usePageTitle(() => t.search.title)
useSaveSide()

const parsed = computed(() => parseSearchQuery(route.query))
const filters = computed(() => parsed.value.filters)
const view = computed(() => parsed.value.view)
const page = computed(() => parsed.value.page)
const filterCount = computed(() => activeFilterCount(filters.value))

/** Writes the search into the address. A new search starts at page 1; changing only the page keeps the rest. */
function go(next: { filters?: SearchFilters; view?: SearchView; page?: number }, replace = false): Promise<unknown> {
  const query = serializeSearch({ filters: next.filters ?? filters.value, view: next.view ?? view.value, page: next.page ?? 1 })
  return (replace ? router.replace : router.push)({ path: route.path, query })
}

function change(next: SearchFilters): void {
  clear()
  void go({ filters: next })
}

// ---- Text ----
const qDraft = ref(filters.value.q ?? '')
watch(
  () => filters.value.q,
  (q) => {
    qDraft.value = q ?? ''
  },
)
function submitQuery(): void {
  change(withValue(filters.value, 'q', qDraft.value.trim() === '' ? null : qDraft.value))
}

// ---- Place: the reference lists ----
const cities = ref<City[]>([])
const districts = ref<District[]>([])
const neighborhoods = ref<Neighborhood[]>([])
const placesFailed = ref(false)

onMounted(async () => {
  try {
    cities.value = await referenceApi.cities()
  } catch {
    placesFailed.value = true
  }
})
watch(
  () => filters.value.cityId,
  async (cityId) => {
    districts.value = []
    if (cityId === undefined) return
    try {
      const list = await referenceApi.districts(cityId)
      if (filters.value.cityId === cityId) districts.value = list
    } catch {
      placesFailed.value = true
    }
  },
  { immediate: true },
)
watch(
  () => filters.value.districtId,
  async (districtId) => {
    neighborhoods.value = []
    if (districtId === undefined) return
    try {
      const list = await referenceApi.neighborhoods(districtId)
      if (filters.value.districtId === districtId) neighborhoods.value = list
    } catch {
      // the neighbourhood is optional; the select stays empty
    }
  },
  { immediate: true },
)

const idOrNull = (e: Event): number | null => {
  const v = (e.target as HTMLSelectElement).value
  return v === '' ? null : Number(v)
}
const onCity = (e: Event): void => change(withCity(filters.value, idOrNull(e)))
const onDistrict = (e: Event): void => change(withDistrict(filters.value, idOrNull(e)))
const onNeighborhood = (e: Event): void => change(withValue(filters.value, 'neighborhoodId', idOrNull(e)))
const onRadius = (e: Event): void => {
  const n = Number((e.target as HTMLSelectElement).value)
  change(withValue(filters.value, 'radiusKm', n === DEFAULT_RADIUS ? null : n))
}
const onSort = (e: Event): void => {
  const v = (e.target as HTMLSelectElement).value
  change(withValue(filters.value, 'sort', v === effectiveSortDefault.value ? null : (v as never)))
}

const effectiveSortDefault = computed(() => (filters.value.lat !== undefined ? 'DISTANCE' : 'NEWEST'))
const sortOptions = computed(() => availableSorts(filters.value))

// ---- "Konumumu kullan": the browser asks once; the position is kept to about 1 km, only in the address ----
const locating = ref(false)
function locate(): void {
  clear()
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    show('warning', t.search.locationUnsupported)
    return
  }
  locating.value = true
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      locating.value = false
      change(withPoint(filters.value, pos.coords.latitude, pos.coords.longitude))
    },
    (err) => {
      locating.value = false
      show('warning', err.code === 1 ? t.search.locationDenied : t.search.locationFailed)
    },
    { enableHighAccuracy: false, maximumAge: 0, timeout: 10_000 },
  )
}

// ---- Results ----
const result = ref<Paged<CourseCard> | null>(null)
const status = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
let token = 0

async function load(): Promise<void> {
  if (view.value !== 'list') return
  const mine = ++token
  status.value = 'loading'
  try {
    const res = await searchApi.courses(filters.value, page.value)
    if (mine !== token) return
    // A page past the end (an old link, a changed filter): go back to the first page
    if (res.items.length === 0 && page.value > 1 && res.totalElements > 0) {
      void go({}, true)
      return
    }
    result.value = res
    status.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    loadError.value = e instanceof ApiError && e.status === 429 ? t.search.rateLimited(waitInWords(e.retryAfter)) : errorMessage(e)
    status.value = 'error'
  }
}

// A signed-in user who opens the search with nothing chosen starts at their home district (profile), if they set one.
const settled = ref(false)
onMounted(async () => {
  if (session.isAuthenticated.value && Object.keys(route.query).length === 0) {
    try {
      await session.ensureAccount()
      const id = session.state.accountId
      if (id && session.state.accountType === 'USER') {
        const account = await accountApi.get(id)
        if (account.homeCityId !== null && account.homeDistrictId !== null && Object.keys(route.query).length === 0) {
          await go({ filters: { cityId: account.homeCityId, districtId: account.homeDistrictId } }, true)
        }
      }
    } catch {
      // no default place; the search just starts open
    }
  }
  settled.value = true
})

watch(
  [() => route.fullPath, settled],
  () => {
    if (settled.value) void load()
  },
  { immediate: true },
)

const total = computed(() => (view.value === 'list' && status.value === 'ready' ? (result.value?.totalElements ?? null) : null))
const radiusNow = computed(() => filters.value.radiusKm ?? DEFAULT_RADIUS)
const radiusOptions = computed(() => (RADIUS_STEPS.includes(radiusNow.value) ? RADIUS_STEPS : [...RADIUS_STEPS, radiusNow.value].sort((a, b) => a - b)))
const wider = computed(() => widerRadius(filters.value))
/** Where the results are, in a word or two: the chosen district or city, or "near you" with a position. */
const context = computed(() => {
  const f = filters.value
  if (f.lat !== undefined) return t.search.nearYou
  if (f.districtId !== undefined) return districts.value.find((d) => d.id === f.districtId)?.name ?? ''
  if (f.cityId !== undefined) return cities.value.find((c) => c.id === f.cityId)?.name ?? ''
  return ''
})

function setView(v: SearchView): void {
  if (v !== view.value) void go({ view: v, page: 1 })
}

// ---- The phone filter panel ----
const panelOpen = ref(false)
const opener = ref<HTMLButtonElement | null>(null)
function closePanel(): void {
  panelOpen.value = false
  void nextTick(() => opener.value?.focus())
}
</script>

<template>
  <section class="search">
    <h1>{{ t.search.title }}</h1>
    <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />

    <form class="bar" role="search" @submit.prevent="submitQuery">
      <div class="field-big">
        <AppIcon name="search" />
        <label for="search-q" class="visually-hidden">{{ t.search.queryLabel }}</label>
        <input id="search-q" v-model="qDraft" type="search" :maxlength="MAX_QUERY_LENGTH" autocomplete="off" :placeholder="t.search.queryPlaceholder" />
      </div>
      <button type="submit" class="btn big" data-test="submit">{{ t.search.submit }}</button>
    </form>

    <div class="layout">
      <SearchFilterPanel :filters="filters" :total="total" :open="panelOpen" @change="change" @clear="change(clearPanelFilters(filters))" @close="closePanel">
        <template #place>
          <fieldset class="place">
            <legend>{{ t.search.place }}</legend>
            <p v-if="placesFailed" class="muted" role="alert">{{ t.search.placesFailed }}</p>
            <template v-if="filters.lat === undefined && !filters.online">
              <select :value="filters.cityId ?? ''" :aria-label="t.search.city" data-test="city" @change="onCity">
                <option value="">{{ t.search.anyCity }}</option>
                <option v-for="c in cities" :key="c.id" :value="c.id">{{ c.name }}</option>
              </select>
              <select :value="filters.districtId ?? ''" :disabled="filters.cityId === undefined" :aria-label="t.search.district" data-test="district" @change="onDistrict">
                <option value="">{{ t.search.anyDistrict }}</option>
                <option v-for="d in districts" :key="d.id" :value="d.id">{{ d.name }}</option>
              </select>
              <select v-if="filters.districtId !== undefined && neighborhoods.length" :value="filters.neighborhoodId ?? ''" :aria-label="t.search.neighborhood" data-test="neighborhood" @change="onNeighborhood">
                <option value="">{{ t.search.anyNeighborhood }}</option>
                <option v-for="n in neighborhoods" :key="n.id" :value="n.id">{{ n.name }}</option>
              </select>
            </template>

            <template v-if="filters.lat !== undefined">
              <p class="using">{{ t.search.usingLocation }}</p>
              <select :value="radiusNow" :aria-label="t.search.distance" data-test="radius" @change="onRadius">
                <option v-for="r in radiusOptions" :key="r" :value="r">{{ t.search.km(r) }}</option>
              </select>
              <button type="button" class="btn quiet small" data-test="remove-location" @click="change(withoutPoint(filters))">{{ t.search.removeLocation }}</button>
            </template>
            <template v-else-if="!filters.online">
              <div class="locate">
                <button type="button" class="btn quiet" :disabled="locating" data-test="locate" @click="locate">
                  <AppIcon name="map-pin" />{{ locating ? t.search.locating : t.search.useMyLocation }}
                </button>
                <p class="muted">{{ t.search.locationNote }}</p>
              </div>
            </template>

          </fieldset>
          <fieldset class="place delivery">
            <legend>{{ t.search.delivery.legend }}</legend>
            <div class="chips">
              <button
                v-for="d in DELIVERIES"
                :key="d"
                type="button"
                class="chip"
                :aria-pressed="deliveryOf(filters) === d ? 'true' : 'false'"
                :data-test="`delivery-${d}`"
                @click="change(withDelivery(filters, d))"
              >
                {{ t.search.delivery[d] }}
              </button>
            </div>
          </fieldset>
        </template>
      </SearchFilterPanel>

      <div class="results">
        <div class="head">
          <p class="count" aria-live="polite">
            <template v-if="total !== null"><strong data-test="count">{{ t.search.resultCount(total) }}</strong><span v-if="context" class="muted ctx">{{ context }}</span></template>
          </p>
          <div class="tools">
            <button
              ref="opener"
              type="button"
              class="btn secondary filters-toggle"
              aria-controls="filter-panel"
              :aria-expanded="panelOpen"
              data-test="filters-open"
              @click="panelOpen = true"
            >{{ filterCount ? t.search.filtersButtonCount(filterCount) : t.search.filtersButton }}</button>
            <label v-if="view === 'list'" class="sort">
              <span>{{ t.search.sortLabel }}</span>
              <select :value="effectiveSort(filters)" data-test="sort" @change="onSort">
                <option v-for="s in sortOptions" :key="s" :value="s">{{ t.search.sorts[s] }}</option>
              </select>
            </label>
            <div class="seg" role="group" :aria-label="t.search.viewLabel">
              <button type="button" :aria-pressed="view === 'list'" data-test="view-list" @click="setView('list')">{{ t.search.viewList }}</button>
              <button type="button" :aria-pressed="view === 'map'" data-test="view-map" @click="setView('map')">{{ t.search.viewMap }}</button>
            </div>
          </div>
        </div>

        <ActiveFilters :filters="filters" @change="change" />

        <SearchMap v-if="view === 'map'" :filters="filters" />

        <template v-else>
          <ErrorState v-if="status === 'error'" :message="loadError" @retry="load" />
          <SkeletonRows v-else-if="status === 'loading' && !result" :rows="6" photo />
          <template v-else-if="result">
            <EmptyState v-if="result.items.length === 0" :title="t.search.emptyTitle" :text="t.search.emptyText">
              <div class="btn-row">
                <button type="button" class="btn secondary" data-test="clear-all" @click="change({})">{{ t.search.clearAll }}</button>
                <button v-if="wider !== null" type="button" class="btn secondary" data-test="wider" @click="change(withValue(filters, 'radiusKm', wider))">{{ t.search.widerDistance }}</button>
              </div>
            </EmptyState>
            <ul v-else class="list" :aria-label="t.search.resultsLabel" :aria-busy="status === 'loading'">
              <CourseRow v-for="c in result.items" :key="c.id" :card="c" @failed="show('error', $event)" @changed="clear" />
            </ul>
            <PagerNav :total-pages="result.totalPages" />
          </template>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
.search { padding-bottom: var(--s6); }
h1 { font-size: var(--fs-display); margin-bottom: var(--s4); }
.bar { display: flex; gap: var(--s3); max-width: calc(var(--w-field-search) + var(--s7) + var(--s6)); margin-bottom: var(--s6); }
.field-big { position: relative; flex: 1 1 auto; min-width: 0; }
.field-big .icon { position: absolute; inset-inline-start: var(--s4); top: 50%; translate: 0 -50%; color: var(--faint); pointer-events: none; }
.field-big input { width: 100%; min-height: calc(var(--target) + var(--s3)); padding-inline-start: calc(var(--s4) + var(--icon) + var(--s3)); font-size: var(--fs-item); }
.btn.big { min-height: calc(var(--target) + var(--s3)); padding-inline: var(--s5); font-size: var(--fs-item); }

.layout { display: block; }
.place { border: 0; padding: 0; margin: 0; min-width: 0; display: flex; flex-direction: column; gap: var(--s2); }
.place legend { padding: 0; font-weight: var(--fw-label); margin-bottom: var(--s2); }
.place select { width: 100%; }
.place .chips { margin-top: var(--s1); }
.place .btn { align-self: flex-start; }
.using { margin: 0; }
.locate { display: flex; flex-direction: column; align-items: flex-start; gap: var(--s1); }
.locate .btn { padding-inline-start: var(--s2); }
.locate p { margin: 0; }

.results { min-width: 0; }
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s3); margin-bottom: var(--s4); }
.count { margin: 0; display: flex; align-items: baseline; gap: var(--s2); }
.ctx { font-size: var(--fs-base); }
.tools { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3); }
.sort { display: inline-flex; align-items: center; gap: var(--s2); color: var(--muted); }
.sort select { min-height: calc(var(--target) - var(--s2)); padding-block: var(--s1); }
.filters-toggle { display: inline-flex; }
.list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--s3); }

@media (min-width: 960px) {
  .layout { display: grid; grid-template-columns: var(--w-filters) minmax(0, 1fr); gap: var(--s6); align-items: start; }
  .filters-toggle { display: none; }
}
@media (max-width: 599px) {
  h1 { font-size: var(--fs-title); }
  .bar { margin-bottom: var(--s5); }
}
</style>
