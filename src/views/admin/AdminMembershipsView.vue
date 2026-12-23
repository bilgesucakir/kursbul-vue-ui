<script setup lang="ts">
/**
 * Üyelikler (docs/admin-panel.md 3.8): one row per provider with its plan, state and store source. Filters (state, plan,
 * source) and the page live in the address. Each row opens the provider's page, where the plan switch lives.
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { adminApi } from '@/api/admin'
import type { AdminMembershipItem, MembershipSource, PlanFilter } from '@/api/adminTypes'
import type { MembershipState, Paged } from '@/api/types'
import DataTable from '@/components/admin/DataTable.vue'
import type { DataColumn } from '@/components/admin/DataTable.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { adminErrorMessage } from '@/admin/errors'
import { oneOf, withParam } from '@/admin/query'
import { usePage } from '@/composables/usePage'
import { usePageTitle } from '@/composables/usePageTitle'
import { formatDate } from '@/format'
import { t } from '@/i18n'
import ActiveChips from '@/components/ui/ActiveChips.vue'
import FilterFields from '@/components/ui/FilterFields.vue'
import { clearTarget, fieldChips } from '@/components/ui/filterFields'
import type { FilterField } from '@/components/ui/filterFields'

const STATES: readonly MembershipState[] = ['ACTIVE', 'GRACE', 'NONE']
const PLANS: readonly PlanFilter[] = ['STARTER', 'PRO']
const SOURCES: readonly MembershipSource[] = ['APP_STORE', 'GOOGLE_PLAY']

const route = useRoute()
const router = useRouter()
const page = usePage()
usePageTitle(() => t.adminCatalog.memberships.title)

/** Başlangıç or Profesyonel, with "ücretsiz ay" while it is in its free month (API doc 27, V38). */
function planText(r: AdminMembershipItem): string {
  if (!r.planCode) return t.admin.none
  const name = m.value.plans[r.planCode] ?? r.planCode
  return r.freeTrial ? t.provider.membership.inFreeMonth(name) : name
}

const state = computed(() => oneOf(route.query.state, STATES))
const plan = computed(() => oneOf(route.query.plan, PLANS))
const source = computed(() => oneOf(route.query.source, SOURCES))

const result = ref<Paged<AdminMembershipItem> | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
let seq = 0

async function load(): Promise<void> {
  const mine = ++seq
  loading.value = true
  error.value = null
  try {
    const r = await adminApi.memberships({ state: state.value, plan: plan.value, source: source.value }, page.value)
    if (mine === seq) result.value = r
  } catch (e) {
    if (mine === seq) error.value = adminErrorMessage(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}
watch([state, plan, source, page], load, { immediate: true })

function setParam(key: string, value: string): void {
  void router.push({ path: route.path, query: withParam(route.query, key, value || undefined) })
}

const m = computed(() => t.adminCatalog.memberships)
const columns = computed<DataColumn[]>(() => [
  { key: 'providerName', label: m.value.cols.provider },
  { key: 'planCode', label: m.value.cols.plan },
  { key: 'state', label: m.value.cols.state },
  { key: 'source', label: m.value.cols.source },
  { key: 'expiresAt', label: m.value.cols.expires },
  { key: 'autoRenew', label: m.value.cols.autoRenew },
])

/** The select filters, written once: FilterFields draws the groups, the chips and "clear" come from the same list. */
const filterFields = computed<FilterField[]>(() => [
  {
    key: 'state',
    id: 'mem-state',
    name: m.value.state,
    value: state.value ?? '',
    test: 'filter-state',
    options: [...STATES.map((s) => ({ value: s, label: m.value.states[s] }))],
    set: (v) => setParam('state', v),
  },
  {
    key: 'plan',
    id: 'mem-plan',
    name: m.value.plan,
    value: plan.value ?? '',
    test: 'filter-plan',
    options: [...PLANS.map((s) => ({ value: s, label: m.value.plans[s] }))],
    set: (v) => setParam('plan', v),
  },
  {
    key: 'source',
    id: 'mem-source',
    name: m.value.source,
    value: source.value ?? '',
    test: 'filter-source',
    options: [...SOURCES.map((s) => ({ value: s, label: m.value.sources[s] }))],
    set: (v) => setParam('source', v),
  },
])
const chips = computed(() => fieldChips(filterFields.value, undefined))
function removeChip(key: string): void {
  filterFields.value.find((f) => f.key === key)?.set('')
}
function clearFilters(): void {
  void router.push(clearTarget(route.path, route.query, ['state', 'plan', 'source']))
}
</script>

<template>
  <h1>{{ m.title }}</h1>
  <form class="filters" role="search" :aria-label="m.filterLabel" @submit.prevent>
    <FilterFields :fields="filterFields" />
  </form>
  <ActiveChips :chips="chips" @remove="removeChip" @clear="clearFilters" />
  <p class="muted">{{ m.hint }}</p>

  <SkeletonRows v-if="loading && !result" :rows="5" />
  <ErrorState v-else-if="error" :message="error" @retry="load" />
  <template v-else-if="result">
    <EmptyState v-if="result.items.length === 0" :title="m.emptyTitle" :text="m.emptyText" />
    <DataTable
      v-else
      :columns="columns"
      :rows="result.items"
      :row-key="(r: AdminMembershipItem) => r.providerId"
      :first-to="(r: AdminMembershipItem) => `/admin/providers/${r.providerId}`"
      :caption="m.listLabel"
    >
      <template #cell-planCode="{ row }">{{ planText(row as AdminMembershipItem) }}</template>
      <template #cell-state="{ row }">{{ m.states[(row as AdminMembershipItem).state] ?? (row as AdminMembershipItem).state }}</template>
      <template #cell-source="{ row }">{{ (row as AdminMembershipItem).source ? (m.sources[(row as AdminMembershipItem).source!] ?? (row as AdminMembershipItem).source) : t.admin.none }}</template>
      <template #cell-expiresAt="{ row }">{{ (row as AdminMembershipItem).expiresAt ? formatDate((row as AdminMembershipItem).expiresAt!) : t.admin.none }}</template>
      <template #cell-autoRenew="{ row }">{{ (row as AdminMembershipItem).autoRenew === null ? t.admin.none : (row as AdminMembershipItem).autoRenew ? t.admin.yes : t.admin.no }}</template>
    </DataTable>
    <PagerNav :total-pages="result.totalPages" />
  </template>
</template>

<style scoped>
.filters { margin: var(--s4) 0; }
</style>
