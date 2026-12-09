<script setup lang="ts">
/**
 * Başvurularım (docs/tabs/my-applications.md, API doc 19): the applications of a USER, newest first, with a status filter and
 * paging in the address (?status=&page=). The list has no tryout details by design, so a row that waits for a tryout reads them
 * from its own application page's data (one small read per such row). Nothing personal goes into the address.
 */
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { applicationApi } from '@/api/applications'
import type { ApplicationStatus, ApplicationSummary, ApplicationTryout } from '@/api/types'
import FilterBar from '@/components/panel/FilterBar.vue'
import type { FilterItem } from '@/components/panel/FilterBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import StatusText from '@/components/ui/StatusText.vue'
import { session } from '@/auth/session'
import { usePageTitle } from '@/composables/usePageTitle'
import { fullName, statusLabel, tryoutWhen } from '@/applications/display'
import { FILTER_STATUSES, myFilterQuery, parseMyFilters, statusKind, toMyListParams } from '@/applications/status'
import type { MyFilters } from '@/applications/status'
import { formatDate } from '@/format'
import { errorMessage, t } from '@/i18n'

const route = useRoute()
usePageTitle(() => t.pages.applications)

const filters = computed<MyFilters>(() => parseMyFilters(route.query))
const items = ref<ApplicationSummary[]>([])
const totalPages = ref(0)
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
    const res = await applicationApi.list(accountId, toMyListParams(filters.value))
    if (mine !== token) return
    items.value = res.items
    totalPages.value = res.totalPages
    state.value = 'ready'
    void loadTryouts(accountId, res.items, mine)
  } catch (e) {
    if (mine !== token) return
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}
watch(() => route.fullPath, () => void load(), { immediate: true })

/** The API gives the tryout only in the detail (never in a list): read it for the rows that wait for one. A failure just leaves the line out. */
async function loadTryouts(accountId: string, rows: ApplicationSummary[], mine: number): Promise<void> {
  const waiting = rows.filter((r) => r.status === 'TRYOUT_PENDING')
  const results = await Promise.allSettled(waiting.map((r) => applicationApi.get(accountId, r.id)))
  if (mine !== token) return
  const found: Record<string, ApplicationTryout> = {}
  results.forEach((res, i) => {
    if (res.status === 'fulfilled' && res.value.tryout) found[waiting[i]!.id] = res.value.tryout
  })
  tryouts.value = found
}

const link = (status: ApplicationStatus | null) => ({ path: '/applications', query: myFilterQuery({ status, page: 1 }) })
const filterItems = computed<FilterItem[]>(() => [
  { to: link(null), label: t.myApps.all, count: null, current: filters.value.status === null },
  ...FILTER_STATUSES.map((s) => ({ to: link(s), label: statusLabel(s), count: null, current: filters.value.status === s })),
])

const forWhom = (a: ApplicationSummary): string => (a.relationship === 'SELF' ? t.myApps.forSelf : t.myApps.forOther(fullName({ firstName: a.applicantFirstName, lastName: a.applicantLastName })))
const tryoutLine = (a: ApplicationSummary): string => {
  const x = tryouts.value[a.id]
  return x ? t.myApps.tryout(tryoutWhen(x.at), x.place) : ''
}
const empty = computed(() => items.value.length === 0 && state.value === 'ready')
</script>

<template>
  <h1>{{ t.pages.applications }}</h1>
  <FilterBar :items="filterItems" :label="t.myApps.filterLabel" />

  <SkeletonRows v-if="state === 'loading'" :rows="4" />
  <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
  <EmptyState v-else-if="empty && filters.status === null" :title="t.myApps.emptyTitle" :text="t.myApps.emptyText" data-test="empty">
    <RouterLink to="/courses" class="btn">{{ t.myApps.emptyAction }}</RouterLink>
  </EmptyState>
  <EmptyState v-else-if="empty" :title="t.myApps.emptyFilterTitle" :text="t.myApps.emptyFilterText" data-test="empty-filter">
    <RouterLink to="/applications" class="btn secondary">{{ t.myApps.showAll }}</RouterLink>
  </EmptyState>
  <template v-else>
    <ul class="rows" :aria-label="t.myApps.listLabel">
      <li v-for="a in items" :key="a.id" class="row surface" data-test="row">
        <div class="main">
          <RouterLink :to="`/applications/${encodeURIComponent(a.id)}`" class="title" data-test="row-link">{{ a.courseName }}</RouterLink>
          <p class="line">{{ forWhom(a) }}</p>
          <p class="line muted">{{ a.providerName }}</p>
        </div>
        <div class="side">
          <StatusText :kind="statusKind(a.status)" data-test="row-status" />
          <p v-if="a.status === 'TRYOUT_PENDING' && tryoutLine(a)" class="line" data-test="row-tryout">{{ tryoutLine(a) }}</p>
          <p class="line muted">{{ t.appView.sentOn(formatDate(a.submittedAt)) }}</p>
        </div>
      </li>
    </ul>
    <PagerNav :total-pages="totalPages" />
  </template>
</template>

<style scoped>
.rows { list-style: none; margin: var(--s3) 0 var(--s4); padding: 0; display: grid; gap: var(--s3); }
.row { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: var(--s2) var(--s5); padding: var(--s4) var(--s5); }
.main { flex: 1 1 16rem; min-width: 0; }
.side { flex: 0 1 18rem; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: var(--s1); }
.title { display: inline-flex; align-items: center; min-height: var(--target); font-size: var(--fs-item); font-weight: var(--fw-label); overflow-wrap: anywhere; }
.line { margin: 0; overflow-wrap: anywhere; }
</style>
