<script setup lang="ts">
/**
 * Başvurularım (docs/tabs/my-applications.md, API doc 19): the applications of a USER, newest first, with a status filter and
 * paging in the address (?status=&page=); search, course type, student, kurum and Sırala over all rows (src/search/ownLists.ts). The list has no tryout details by design, so a row that waits for a tryout reads them
 * from its own application page's data (one small read per such row). Nothing personal goes into the address.
 */
import CourtLines from '@/components/ui/CourtLines.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { allRows } from '@/api/allRows'
import { applicationApi } from '@/api/applications'
import type { ApplicationStatus, ApplicationSummary, ApplicationTryout } from '@/api/types'
import FilterBar from '@/components/panel/FilterBar.vue'
import OwnListTools from '@/components/search/OwnListTools.vue'
import type { FilterField } from '@/components/ui/filterFields'
import type { FilterItem } from '@/components/panel/FilterBar.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import StatusText from '@/components/ui/StatusText.vue'
import type { StatusKind } from '@/components/ui/StatusText.vue'
import { session } from '@/auth/session'
import { useOwnList } from '@/composables/useOwnList'
import { usePageTitle } from '@/composables/usePageTitle'
import { fullName, statusLabel, tryoutWhen } from '@/applications/display'
import { FILTER_STATUSES, myFilterQuery, parseMyFilters, statusKind } from '@/applications/status'
import type { MyFilters } from '@/applications/status'
import { formatDate } from '@/format'
import { errorMessage, t } from '@/i18n'

const route = useRoute()
const router = useRouter()
usePageTitle(() => t.pages.applications)

const filters = computed<MyFilters>(() => parseMyFilters(route.query))
const items = ref<ApplicationSummary[]>([])
const studentOf = (a: ApplicationSummary): string => fullName({ firstName: a.applicantFirstName, lastName: a.applicantLastName })
const { query, choices, found, shown, totalPages, narrowed, clear } = useOwnList(
  items,
  (a) => ({ type: a.courseType, course: a.courseName, provider: a.providerName, student: studentOf(a) }),
  (a) => filters.value.status === null || a.status === filters.value.status,
)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
const tryouts = ref<Record<string, ApplicationTryout>>({})
let token = 0

async function load(): Promise<void> {
  const accountId = session.state.accountId
  if (!accountId) return
  const mine = ++token
  state.value = 'loading'
  try {
    const res = await allRows((page, size) => applicationApi.list(accountId, { page, size }))
    if (mine !== token) return
    items.value = res
    tryouts.value = {}
    state.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}
void load()

/** The API gives the tryout only in the detail (never in a list): read it for the shown rows that wait for one. A failure just leaves the line out. */
async function loadTryouts(rows: ApplicationSummary[]): Promise<void> {
  const accountId = session.state.accountId
  const mine = token
  const waiting = rows.filter((r) => r.status === 'TRYOUT_PENDING' && !tryouts.value[r.id])
  if (!accountId || !waiting.length) return
  const results = await Promise.allSettled(waiting.map((r) => applicationApi.get(accountId, r.id)))
  if (mine !== token) return
  const got: Record<string, ApplicationTryout> = {}
  results.forEach((res, i) => {
    if (res.status === 'fulfilled' && res.value.tryout) got[waiting[i]!.id] = res.value.tryout
  })
  tryouts.value = { ...tryouts.value, ...got }
}
watch(shown, (rows) => void loadTryouts(rows), { immediate: true })

const link = (status: ApplicationStatus | null) => ({ path: '/applications', query: myFilterQuery({ status, page: 1 }) })
const filterItems = computed<FilterItem[]>(() => [
  { to: link(null), label: t.myApps.all, count: null, current: filters.value.status === null },
  ...FILTER_STATUSES.map((s) => ({ to: link(s), label: statusLabel(s), count: null, current: filters.value.status === s })),
])

const forWhom = (a: ApplicationSummary): string => (a.relationship === 'SELF' ? t.myApps.forSelf : t.myApps.forOther(studentOf(a)))
const tryoutLine = (a: ApplicationSummary): string => {
  const x = tryouts.value[a.id]
  return x ? t.myApps.tryout(tryoutWhen(x.at), x.place) : ''
}
const empty = computed(() => items.value.length === 0 && state.value === 'ready')

/** Phones: the nine status pills of the band are one select with the other filters, behind the same funnel. */
const statusField = computed<FilterField[]>(() => [{
  key: 'status', id: 'my-apps-status', name: t.ownLists.status, allLabel: t.ownLists.allStatuses, value: filters.value.status ?? '',
  options: FILTER_STATUSES.map((s) => ({ value: s, label: statusLabel(s) })), set: (v) => void router.push(link((v || null) as ApplicationStatus | null)), test: 'own-status',
}])
function clearAll(): void {
  clear()
  if (filters.value.status) void router.push(link(null))
}
</script>

<template>
  <!-- Design 3.0 (route meta design3): navy band with the title and the status filters as pills; each application a card with its course type's colour -->
  <div class="d3-theme d3-page">
    <div class="band d3-band">
      <CourtLines class="court" />
      <div class="wrap">
        <h1>{{ t.pages.applications }}</h1>
        <FilterBar v-if="items.length" class="pills" :items="filterItems" :label="t.myApps.filterLabel" />
      </div>
    </div>

    <div class="wrap body">
      <div class="cols">
      <div class="list">
      <div v-if="state === 'loading'" class="pane"><SkeletonRows :rows="4" /></div>
      <div v-else-if="state === 'error'" class="pane"><ErrorState :message="loadError" @retry="load" /></div>
      <div v-else-if="empty" class="pane">
        <EmptyState :title="t.myApps.emptyTitle" :text="t.myApps.emptyText" data-test="empty">
          <RouterLink to="/courses" class="btn">{{ t.myApps.emptyAction }}</RouterLink>
        </EmptyState>
      </div>
      <template v-else>
        <div class="pane tools"><OwnListTools id="my-apps" v-model="query" :choices="choices" :extra="statusField" @clear="clearAll" /></div>
        <div v-if="!found.length" class="pane">
          <EmptyState v-if="narrowed" :title="t.ownLists.emptyApplications" data-test="empty-filter">
            <button type="button" class="btn secondary" @click="clearAll">{{ t.ownLists.clear }}</button>
          </EmptyState>
          <EmptyState v-else :title="t.myApps.emptyFilterTitle" :text="t.myApps.emptyFilterText" data-test="empty-filter">
            <RouterLink to="/applications" class="btn secondary">{{ t.myApps.showAll }}</RouterLink>
          </EmptyState>
        </div>
        <ul v-else class="rows" :aria-label="t.myApps.listLabel">
          <li v-for="a in shown" :key="a.id" :class="['row', a.courseType ? `type-${a.courseType.toLowerCase()}` : '']" data-test="row">
            <div class="main">
              <!-- the course name is the row's link; it covers the whole card -->
              <RouterLink :to="`/applications/${encodeURIComponent(a.id)}`" class="title" data-test="row-link">{{ a.courseName }}</RouterLink>
              <p class="line who">{{ forWhom(a) }}</p>
              <p class="line muted">{{ a.providerName }}</p>
            </div>
            <div class="side">
              <StatusText :kind="statusKind(a.status)" class="status-pill" data-test="row-status" />
              <p v-if="a.status === 'TRYOUT_PENDING' && tryoutLine(a)" class="line tryout" data-test="row-tryout">{{ tryoutLine(a) }}</p>
              <p class="line muted date">{{ t.appView.sentOn(formatDate(a.submittedAt)) }}</p>
            </div>
            <AppIcon name="chevron-right" class="go" aria-hidden="true" />
          </li>
        </ul>
        <PagerNav v-if="found.length" :total-pages="totalPages" />
      </template>
      </div>

      <!-- the process in a few lines, each step in its status colour (owner, 2026-12-19) -->
      <aside class="how" aria-labelledby="how-title" data-test="how">
        <span class="how-icon" aria-hidden="true"><AppIcon name="apply" /></span>
        <h2 id="how-title">{{ t.myApps.howTitle }}</h2>
        <ol class="steps">
          <li v-for="st in t.myApps.howSteps" :key="st.kind">
            <StatusText :kind="st.kind as StatusKind" />
            <span>{{ st.text }}</span>
          </li>
        </ol>
        <p class="how-note">{{ t.myApps.howNote }}</p>
      </aside>
      </div>
    </div>
  </div>
</template>

<style scoped>
.d3-page { background: var(--d3-page); color: var(--ink); padding-bottom: var(--gap-section); }
.wrap { max-width: var(--w-site); margin: 0 auto; padding-inline: var(--s4); }
.band { position: relative; overflow: hidden; background: var(--d3-band); color: var(--d3-on-band); padding: var(--s6) 0 var(--d3-band-bottom); }
.band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.court { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.08; pointer-events: none; color: var(--d3-on-band); }
.band .wrap { position: relative; }
.band :deep(a:focus-visible) { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); }
h1 { margin: 0 0 var(--s4); font-size: var(--d3-fs-h1); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 1; color: var(--d3-on-band); }
/* the status filters as glass pills on the band; the chosen one white */
.pills :deep(ul) { display: flex; flex-wrap: wrap; gap: var(--s2); margin: 0; padding: 0; list-style: none; border: 0; }
.pills :deep(a) { display: inline-flex; align-items: center; min-height: var(--d3-h-seg); padding: 0 var(--s4); border: 0; border-radius: var(--radius-pill); background: var(--d3-glass); color: var(--d3-on-band); font-weight: 700; text-decoration: none; }
.pills :deep(a:hover) { background: var(--d3-glass-hover); color: var(--d3-on-band); }
.pills :deep(a[aria-current='page']) { background: var(--d3-on-band); color: var(--d3-band); }
/* each status filter carries its status colour as a dot (same order as FILTER_STATUSES; Tümü has none) */
.pills :deep(li:not(:first-child) a)::before { content: ''; width: var(--size-dot-s); height: var(--size-dot-s); margin-inline-end: var(--s2); border-radius: 50%; background: var(--dot); }
.pills :deep(li:nth-child(2)) { --dot: var(--d3-type-education); }
.pills :deep(li:nth-child(3)) { --dot: var(--d3-action); }
.pills :deep(li:nth-child(4)) { --dot: var(--d3-type-music); }
.pills :deep(li:nth-child(5)) { --dot: var(--d3-type-sports); }
.pills :deep(li:nth-child(6)) { --dot: var(--d3-type-art); }
.pills :deep(li:nth-child(7)) { --dot: var(--d3-on-band-soft); }
.pills :deep(li:nth-child(8)) { --dot: var(--d3-type-crafts); }
.pills :deep(li:nth-child(9)) { --dot: var(--d3-type-art); }

.body { position: relative; margin-top: calc(-1 * var(--d3-overlap-phone)); }
.cols { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s5); align-items: start; }
.list { min-width: 0; }
.how { padding: var(--s5); border-radius: var(--d3-radius-card); background: var(--surface); }
.how-icon { display: grid; place-items: center; width: var(--d3-size-dot); height: var(--d3-size-dot); border-radius: 50%; background: var(--d3-type-music); color: var(--d3-on-type); }
.how h2 { margin: var(--s3) 0 var(--s4); font-size: var(--d3-fs-lead); font-weight: 900; }
.steps { display: grid; gap: var(--s4); margin: 0; padding: 0; list-style: none; counter-reset: none; }
.steps li { display: grid; gap: var(--s1); justify-items: start; }
.how-note { margin: var(--s4) 0 0; color: var(--muted); font-size: var(--fs-small); }
.pane { padding: var(--s5); border-radius: var(--d3-radius-card); background: var(--surface); }
.tools { margin-bottom: var(--s4); padding-block: var(--s4); }
.tools :deep(.list-tools) { margin-bottom: 0; }
/* the pills in the band are the status filter; the select is for phones */
.tools :deep(.field:has(#my-apps-status)) { display: none; }
.rows { display: grid; gap: var(--s3); margin: 0 0 var(--s5); padding: 0; list-style: none; }
.row { --c: var(--d3-action); position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: var(--s4); padding: var(--s4) var(--s5) var(--s4) calc(var(--s5) + var(--s2)); border-radius: var(--d3-radius-card); background: var(--surface); overflow: hidden; }
.row::before { content: ''; position: absolute; inset-block: 0; inset-inline-start: 0; width: var(--s2); background: var(--c); }
.row:hover { background: var(--raised); }
.type-sports { --c: var(--d3-type-sports); }
.type-art { --c: var(--d3-type-art); }
.type-music { --c: var(--d3-type-music); }
.type-crafts_hobbies { --c: var(--d3-type-crafts); }
.type-education { --c: var(--d3-type-education); }
.main, .side { min-width: 0; }
.title { display: block; color: var(--ink); font-size: var(--d3-fs-row); font-weight: 900; text-decoration: none; overflow-wrap: anywhere; }
.title::after { content: ''; position: absolute; inset: 0; } /* the whole card opens the application */
.title:hover { color: var(--primary-text); }
.line { margin: var(--s1) 0 0; overflow-wrap: anywhere; }
.who { font-weight: 700; }
.side { display: flex; flex-direction: column; align-items: flex-end; gap: var(--s1); text-align: end; }
.status-pill { display: inline-flex; align-items: center; min-height: var(--s6); padding: 0 var(--s3); border-radius: var(--radius-pill); font-weight: 800; }
.tryout { font-weight: 700; }
.date { font-size: var(--fs-small); }
.go { color: var(--muted); }
.row:focus-within { outline: var(--ring) solid var(--d3-focus); outline-offset: var(--ring-offset); }
.title:focus-visible { outline: none; }

@media (min-width: 960px) {
  .body { margin-top: calc(-1 * var(--d3-overlap)); }
  .cols { grid-template-columns: minmax(0, 1fr) var(--d3-w-aside); }
  .how { position: sticky; top: var(--s4); }
}
@media (max-width: 599px) {
  h1 { font-size: var(--d3-fs-h1-phone); }
  /* phones: the status is a select in the tools instead of nine pills */
  .pills { display: none; }
  .tools :deep(.field:has(#my-apps-status)) { display: block; }
  .row { grid-template-columns: minmax(0, 1fr) auto; padding: var(--s4) var(--s4) var(--s4) calc(var(--s4) + var(--s2)); }
  .side { grid-column: 1; grid-row: 2; align-items: flex-start; text-align: start; }
  .go { grid-column: 2; grid-row: 1 / span 2; }
}
</style>
