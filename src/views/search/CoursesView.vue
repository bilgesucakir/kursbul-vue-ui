<script setup lang="ts">
/**
 * Kurs ara (docs/tabs/course-search.md, API doc 18): open to everyone. Text, place, the side-panel filters, sort, the list / map switch
 * and the page all live in the address (?types=SPORTS&districtId=12&page=2), so back and shared links work; a bad value in the
 * address is ignored. The address is the only state: every control writes to it, and the results follow it.
 * Design 3.0 (docs/STATUS.md, first page of the page-by-page redesign): the navy band with the search and the five type pills, the results on a card
 * over the band, the filters in a sheet behind the funnel, and the yellow course-finder card as the only side box.
 */
import CourtLines from '@/components/ui/CourtLines.vue'
import { computed, defineAsyncComponent, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { accountApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import { referenceApi } from '@/api/reference'
import { searchApi } from '@/api/search'
import type { CourseCard, CourseType, District, City, Neighborhood, Paged } from '@/api/types'
import ActiveFilters from '@/components/search/ActiveFilters.vue'
import CourseRowD3 from '@/components/search/CourseRowD3.vue'
import TypePills from '@/components/search/TypePills.vue'
import CourseFinder from '@/components/search/CourseFinder.vue'
import SearchFilterPanel from '@/components/search/SearchFilterPanel.vue'
import FilterGroup from '@/components/ui/FilterGroup.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import FilterToggle from '@/components/ui/FilterToggle.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { session } from '@/auth/session'
import { useBackToClose } from '@/composables/useBackToClose'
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
  withTypes,
  withCity,
  withDistrict,
  withPoint,
  withValue,
  withoutPoint,
  onlineOnly,
} from '@/search/filters'
import type { SearchFilters, SearchView } from '@/search/filters'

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
/** The course types show on the type pills, so they do not fill the funnel (owner, 2026-12-18: "Spor is twice selected") */
const filterCount = computed(() => activeFilterCount({ ...filters.value, types: undefined }))
const onlyOnline = computed(() => onlineOnly(filters.value))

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

/** Design 3.0: the heading over the results names the type when exactly one is chosen ("Spor kursları"), with a short bar in its colour. */
const chosenType = computed<CourseType | null>(() => (filters.value.types?.length === 1 ? (filters.value.types[0] ?? null) : null))
const heading = computed(() => (chosenType.value ? t.search.typeHeading(t.courses.types[chosenType.value] ?? '') : t.search.headingAll))
function onTypes(types: CourseType[]): void {
  clear()
  change(withTypes(filters.value, types))
}

function setView(v: SearchView): void {
  if (v !== view.value) void go({ view: v, page: 1 })
}

// ---- The phone filter panel ----
const panelOpen = ref(false)
const opener = ref<InstanceType<typeof FilterToggle> | null>(null)
function closePanel(): void {
  panelOpen.value = false
  void nextTick(() => (opener.value?.$el as HTMLElement | undefined)?.focus())
}
// The phone's back button closes the sheet instead of leaving the page
useBackToClose(panelOpen, closePanel)
</script>

<template>
  <div class="d3-theme d3-page">
    <div class="band d3-band">
      <!-- faint court lines, drawn: decoration only -->
      <CourtLines class="court" />
      <div class="wrap">
        <section class="hero">
          <p class="hello">{{ t.search.hello }}</p>
          <h1>{{ t.search.title }}</h1>
          <form class="searchbar" role="search" @submit.prevent="submitQuery">
            <div class="field-big">
              <button type="submit" class="field-icon" :aria-label="t.search.submit" data-test="submit-icon"><AppIcon name="search" /></button>
              <label for="search-q" class="visually-hidden">{{ t.search.queryLabel }}</label>
              <input id="search-q" v-model="qDraft" type="search" :maxlength="MAX_QUERY_LENGTH" autocomplete="off" :placeholder="t.search.queryPlaceholder" />
            </div>
            <!-- The funnel opens the filters sheet; it is filled while any filter is set -->
            <FilterToggle ref="opener" until="always" :filled="filterCount > 0" :expanded="panelOpen" controls="filter-panel" data-test="filters-open" @click="panelOpen = true" />
            <button type="submit" class="ara" data-test="submit">{{ t.search.submit }}</button>
          </form>
        </section>
        <TypePills class="type-row" :types="filters.types" @change="onTypes" />
      </div>
    </div>

    <div class="wrap">
      <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />

      <SearchFilterPanel sheet :filters="filters" :total="total" :open="panelOpen" @change="change" @clear="change(clearPanelFilters(filters))" @close="closePanel">
        <template #place>
          <FilterGroup single icon="map-pin" tone="--d3-type-education" :name="t.search.place" :value="context">
          <fieldset class="place">
            <legend>{{ t.search.place }}</legend>
            <p v-if="placesFailed" class="muted" role="alert">{{ t.search.placesFailed }}</p>
            <template v-if="filters.lat === undefined && !onlyOnline">
              <select :value="filters.cityId ?? ''" :aria-label="t.search.city" data-test="city" @change="onCity">
                <option value="">{{ t.search.anyCity }}</option>
                <option v-for="c in cities" :key="c.id" :value="c.id">{{ c.name }}</option>
              </select>
              <select v-if="filters.cityId !== undefined" :value="filters.districtId ?? ''" :aria-label="t.search.district" data-test="district" @change="onDistrict">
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
              <button type="button" class="btn quiet" data-test="remove-location" @click="change(withoutPoint(filters))">{{ t.search.removeLocation }}</button>
            </template>
            <template v-else-if="!onlyOnline">
              <div class="locate">
                <button type="button" class="btn quiet" :disabled="locating" data-test="locate" @click="locate">
                  <AppIcon name="map-pin" />{{ locating ? t.search.locating : t.search.useMyLocation }}
                </button>
              </div>
            </template>

          </fieldset>
          </FilterGroup>
        </template>
      </SearchFilterPanel>

      <div class="layout">
        <section class="results" :aria-label="t.search.resultsLabel">
          <div class="top">
            <div class="bar">
              <div>
                <h2 :class="['h', chosenType ? `type-${chosenType.toLowerCase()}` : '']" data-test="results-heading">{{ heading }}</h2>
                <p class="count" aria-live="polite">
                  <template v-if="total !== null"><strong data-test="count">{{ t.search.foundCount(total) }}</strong><span v-if="context" class="ctx">{{ context }}</span></template>
                </p>
              </div>
              <div class="tools">
                <div class="seg view" role="group" :aria-label="t.search.viewLabel">
                  <button type="button" :aria-pressed="view === 'list'" data-test="view-list" @click="setView('list')"><AppIcon name="list" />{{ t.search.viewList }}</button>
                  <button type="button" :aria-pressed="view === 'map'" data-test="view-map" @click="setView('map')"><AppIcon name="map" />{{ t.search.viewMap }}</button>
                </div>
                <select v-if="view === 'list'" class="sort" :value="effectiveSort(filters)" :aria-label="t.search.sortLabel" data-test="sort" @change="onSort">
                  <option v-for="s in sortOptions" :key="s" :value="s">{{ t.search.sorts[s] }}</option>
                </select>
              </div>
            </div>
            <ActiveFilters hide-types :filters="filters" @change="change" />
          </div>

          <div class="body">
            <SearchMap v-if="view === 'map'" :filters="filters" />

            <template v-else>
              <ErrorState v-if="status === 'error'" :message="loadError" @retry="load" />
              <SkeletonRows v-else-if="status === 'loading' && !result" :rows="6" />
              <template v-else-if="result">
                <EmptyState v-if="result.items.length === 0" :title="t.search.emptyTitle" :text="t.search.emptyText">
                  <div class="btn-row">
                    <button type="button" class="btn secondary" data-test="clear-all" @click="change({})">{{ t.search.clearAll }}</button>
                    <button v-if="wider !== null" type="button" class="btn secondary" data-test="wider" @click="change(withValue(filters, 'radiusKm', wider))">{{ t.search.widerDistance }}</button>
                  </div>
                </EmptyState>
                <ul v-else class="list" :aria-label="t.search.resultsLabel" :aria-busy="status === 'loading'">
                  <CourseRowD3 v-for="c in result.items" :key="c.id" :card="c" @failed="show('error', $event)" @changed="clear" />
                </ul>
                <PagerNav :total-pages="result.totalPages" />
              </template>
            </template>
          </div>
        </section>

        <aside class="side" :aria-label="t.finder.title">
          <CourseFinder card />
        </aside>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Design 3.0 (tokens.css --d3-*): everything here takes its values from tokens; the shared pieces inside follow .d3-theme. */
.d3-page { background: var(--d3-page); color: var(--ink); }
.wrap { max-width: var(--w-site); margin: 0 auto; padding-inline: var(--s4); }

/* ---- the navy band: it continues the site header above it ---- */
.band { position: relative; overflow: hidden; background: var(--d3-band); color: var(--d3-on-band); padding-bottom: var(--d3-band-bottom); }
.band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.court { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.08; pointer-events: none; color: var(--d3-on-band); }
.band .wrap { position: relative; }
.hero { position: relative; padding: var(--s6) 0 0 var(--s6); margin: var(--s4) 0 var(--s5); }
.hero::before, .hero::after { content: ''; position: absolute; left: 0; width: var(--d3-frame); border-left: var(--d3-frame-line) solid var(--d3-type-art); pointer-events: none; }
.hero::before { top: 0; height: var(--d3-frame); border-top: var(--d3-frame-line) solid var(--d3-type-art); }
.hero::after { bottom: calc(-1 * var(--s2)); /* ends above the type pills */ height: calc(var(--d3-frame) / 2.5); border-bottom: var(--d3-frame-line) solid var(--d3-type-art); }
/* type pills start where the search bar starts (inside the coral bracket) */
.band .type-row { padding-inline-start: var(--s6); }
.hello { margin: 0; font-size: var(--d3-fs-lead); font-weight: 600; color: var(--d3-on-band-soft); }
h1 { margin: var(--s2) 0 0; font-size: var(--d3-fs-h1); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 1; color: var(--d3-on-band); }
.searchbar { display: flex; gap: var(--s2); margin-top: var(--s5); max-width: var(--d3-w-search); }
.field-big { position: relative; flex: 1 1 auto; min-width: 0; }
.field-big input { width: 100%; min-height: var(--d3-h-field); padding-inline: calc(var(--s5) + var(--icon) + var(--s3)) var(--s5); border-radius: var(--radius-pill); background: var(--d3-field-light); color: var(--d3-ink-light); font-size: var(--fs-text); }
.field-big input::placeholder { color: var(--d3-faint-light); }
.field-big input:hover:not(:focus) { background: var(--d3-field-light); }
.field-icon { position: absolute; inset-inline-start: var(--s4); top: 50%; translate: 0 -50%; display: grid; place-items: center; padding: 0; border: 0; background: none; color: var(--d3-ink-light); cursor: pointer; border-radius: 50%; }
.ara { min-height: var(--d3-h-field); padding: 0 var(--s6); border: 0; border-radius: var(--radius-pill); background: var(--d3-action); color: var(--d3-on-action); font: inherit; font-weight: 800; white-space: nowrap; cursor: pointer; }
.ara:hover { background: var(--d3-action-hover); }
/* the funnel is a round glass button next to the field */
.searchbar :deep(.filter-toggle.btn) { width: var(--d3-h-field); min-height: var(--d3-h-field); background: var(--d3-glass-strong); color: var(--d3-on-band); border-radius: 50%; }
.searchbar :deep(.filter-toggle.btn:hover:not(:disabled)) { background: var(--d3-glass-hover); color: var(--d3-on-band); }
.searchbar :deep(.filter-toggle.btn.filled) { background: var(--d3-on-band); color: var(--d3-band); }
.band :deep(button:focus-visible), .band :deep(input:focus-visible) { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); }
.band :deep(input:focus) { border-color: transparent; }

/* ---- the results card, rising over the band ---- */
.layout { display: grid; grid-template-columns: minmax(0, 1fr) var(--d3-w-aside); gap: var(--s5); align-items: start; margin-top: calc(-1 * var(--d3-overlap)); position: relative; }
.results { min-width: 0; background: var(--surface); border-radius: var(--d3-radius-card); overflow: hidden; }
.top { padding: var(--s5) var(--s5) var(--s3); }
.bar { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); }
.h { display: flex; align-items: center; gap: var(--s3); margin: 0; font-size: var(--d3-fs-h2); font-weight: 900; letter-spacing: -0.025em; }
.h::before { content: ''; width: var(--s2); height: 1.3em; border-radius: var(--s1); background: var(--c, var(--d3-action)); }
.type-sports { --c: var(--d3-type-sports); }
.type-art { --c: var(--d3-type-art); }
.type-music { --c: var(--d3-type-music); }
.type-crafts_hobbies { --c: var(--d3-type-crafts); }
.type-education { --c: var(--d3-type-education); }
.count { display: flex; align-items: baseline; gap: var(--s2); margin: var(--s1) 0 0; color: var(--muted); font-weight: 700; }
.count:empty { display: none; }
.tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: var(--s2); }
.view { padding: var(--s1); border-radius: var(--radius-pill); }
.view button { gap: var(--s2); min-height: var(--d3-h-seg); padding: 0 var(--s4); border-radius: var(--radius-pill); font-weight: 800; }
.view button:hover { color: var(--ink); }
.view [aria-pressed='true'] { background: var(--d3-action); color: var(--d3-on-action); }
.view [aria-pressed='true']:hover { color: var(--d3-on-action); }
.sort { min-height: var(--target); font-weight: 700; }
.body { padding: 0 var(--s3) var(--s5); }
.list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--s1); }
.body :deep(.pager) { padding-top: var(--s4); }

/* ---- the side: only the course finder ---- */
.side { display: grid; gap: var(--s4); }

/* ---- the filters sheet content (place group) ---- */
.place { border: 0; padding: 0; margin: 0; min-width: 0; display: flex; flex-direction: column; gap: var(--s2); }
.place legend { padding: 0; font-weight: var(--fw-label); margin-bottom: var(--s2); }
.place select { width: 100%; }
.place .chips { margin-top: var(--s1); }
.place .btn { align-self: flex-start; }
.using { margin: 0; }
.locate { display: flex; flex-direction: column; align-items: flex-start; gap: var(--s1); }
.locate p { margin: 0; }

@media (max-width: 959px) {
  .layout { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 599px) {
  .hero { padding: var(--s5) 0 0 var(--s4); }
  .hero::before, .hero::after { width: var(--d3-frame-phone); border-left-width: var(--d3-frame-line-phone); }
  .hero::before { height: var(--d3-frame-phone); border-top-width: var(--d3-frame-line-phone); }
  .hero::after { height: calc(var(--d3-frame-phone) / 2.2); border-bottom-width: var(--d3-frame-line-phone); bottom: calc(-1 * var(--s2)); }
  /* the pills scroll edge to edge (negative margin + s4 padding); add the hero's s4 inset */
  .band .type-row { padding-inline-start: calc(var(--s4) * 2); }
  .band { padding-bottom: calc(var(--d3-overlap-phone) + var(--s4)); }
  .layout { margin-top: calc(-1 * var(--d3-overlap-phone)); }
  .ara { display: none; } /* a phone submits with Enter or the search icon */
  .bar { flex-wrap: wrap; }
  .tools { width: 100%; justify-content: space-between; }
  .top { padding: var(--s4) var(--s4) var(--s2); }
  .body { padding-inline: var(--s1); }
}
</style>
