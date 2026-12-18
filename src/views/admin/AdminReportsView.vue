<script setup lang="ts">
/**
 * Şikayetler (docs/admin-panel.md 3.2): the report queue. Filters (status, target type) and the page live in the address,
 * so back and shared links work. The API puts open reports first, oldest first.
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { adminApi } from '@/api/admin'
import type { AdminReportItem, ReportStatus, ReportTargetType } from '@/api/adminTypes'
import type { Paged } from '@/api/types'
import DataTable from '@/components/admin/DataTable.vue'
import type { DataColumn } from '@/components/admin/DataTable.vue'
import ReportStatusPill from '@/components/admin/ReportStatus.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { adminErrorMessage } from '@/admin/errors'
import { usePage } from '@/composables/usePage'
import { usePageTitle } from '@/composables/usePageTitle'
import { formatDateTime } from '@/format'
import { t } from '@/i18n'
import ActiveChips from '@/components/ui/ActiveChips.vue'
import FilterFields from '@/components/ui/FilterFields.vue'
import { clearTarget, fieldChips } from '@/components/ui/filterFields'
import type { FilterField } from '@/components/ui/filterFields'

const STATUSES: ReportStatus[] = ['OPEN', 'RESOLVED', 'DISMISSED']
const TARGETS: ReportTargetType[] = ['MESSAGE', 'COURSE', 'PROVIDER', 'IMAGE']

const route = useRoute()
const router = useRouter()
const page = usePage()
usePageTitle(() => t.admin.reports.title)

function one(v: unknown): string | undefined {
  const s = Array.isArray(v) ? v[0] : v
  return typeof s === 'string' ? s : undefined
}
const status = computed(() => STATUSES.find((s) => s === one(route.query.status)))
const targetType = computed(() => (TARGETS as string[]).includes(one(route.query.targetType) ?? '') ? (one(route.query.targetType) as ReportTargetType) : undefined)

const result = ref<Paged<AdminReportItem> | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
let seq = 0

async function load(): Promise<void> {
  const mine = ++seq
  loading.value = true
  error.value = null
  try {
    const r = await adminApi.reports({ status: status.value, targetType: targetType.value }, page.value)
    if (mine === seq) result.value = r
  } catch (e) {
    if (mine === seq) error.value = adminErrorMessage(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}
watch([status, targetType, page], load, { immediate: true })

function setFilter(key: 'status' | 'targetType', value: string): void {
  const query = { ...route.query, [key]: value || undefined }
  delete query.page
  void router.push({ path: route.path, query })
}

const columns = computed<DataColumn[]>(() => [
  { key: 'createdAt', label: t.admin.reports.cols.date },
  { key: 'targetType', label: t.admin.reports.cols.target },
  { key: 'reason', label: t.admin.reports.cols.reason },
  { key: 'reporter', label: t.admin.reports.cols.reporter },
  { key: 'status', label: t.admin.reports.cols.status },
])

function shorten(text: string, max = 70): string {
  const chars = Array.from(text.replace(/\s+/g, ' ').trim())
  return chars.length > max ? `${chars.slice(0, max - 1).join('')}…` : chars.join('')
}

/** The select filters, written once: FilterFields draws the groups, the chips and "clear" come from the same list. */
const filterFields = computed<FilterField[]>(() => [
  {
    key: 'status',
    id: 'rep-status',
    name: t.admin.reports.status,
    value: status.value ?? '',
    test: 'filter-status',
    options: [...STATUSES.map((s) => ({ value: s, label: t.admin.reports.statuses[s] }))],
    set: (v) => setFilter('status', v),
  },
  {
    key: 'targetType',
    id: 'rep-target',
    name: t.admin.reports.targetType,
    value: targetType.value ?? '',
    test: 'filter-target',
    options: [...TARGETS.map((s) => ({ value: s, label: t.admin.reports.targetTypes[s] }))],
    set: (v) => setFilter('targetType', v),
  },
])
const chips = computed(() => fieldChips(filterFields.value, undefined))
function removeChip(key: string): void {
  filterFields.value.find((f) => f.key === key)?.set('')
}
function clearFilters(): void {
  void router.push(clearTarget(route.path, route.query, ['status', 'targetType']))
}
</script>

<template>
  <h1>{{ t.admin.reports.title }}</h1>
  <form class="filters" role="search" :aria-label="t.admin.reports.filterLabel" @submit.prevent>
    <FilterFields :fields="filterFields" />
  </form>
  <ActiveChips :chips="chips" @remove="removeChip" @clear="clearFilters" />

  <SkeletonRows v-if="loading && !result" :rows="5" />
  <ErrorState v-else-if="error" :message="error" @retry="load" />
  <template v-else-if="result">
    <EmptyState v-if="result.items.length === 0" :title="t.admin.reports.emptyTitle" :text="t.admin.reports.emptyText" />
    <DataTable
      v-else
      :columns="columns"
      :rows="result.items"
      :row-key="(r: AdminReportItem) => r.id"
      :first-to="(r: AdminReportItem) => `/admin/reports/${r.id}`"
      :caption="t.admin.reports.listLabel"
    >
      <template #cell-createdAt="{ row }">{{ formatDateTime((row as AdminReportItem).createdAt) }}</template>
      <template #cell-targetType="{ row }">{{ t.admin.reports.targetTypes[(row as AdminReportItem).targetType] ?? (row as AdminReportItem).targetType }}</template>
      <template #cell-reason="{ row }">{{ shorten((row as AdminReportItem).reason) }}</template>
      <template #cell-reporter="{ row }">{{ (row as AdminReportItem).reporter?.name ?? t.admin.reports.reporterGone }}</template>
      <template #cell-status="{ row }"><ReportStatusPill :status="(row as AdminReportItem).status" /></template>
    </DataTable>
    <PagerNav :total-pages="result.totalPages" />
  </template>
</template>

<style scoped>
.filters { margin: var(--s4) 0; }
</style>
