<script setup lang="ts">
/**
 * Kampanyalar (docs/admin-panel.md 3.11, API doc 28): sponsor deals entered by the admin. The list shows sponsor, title,
 * dates and state (Taslak, Yayında, Bitti); the status filter and the page live in the address.
 * A promotion is not a course discount and shares nothing with it.
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { adminApi } from '@/api/admin'
import type { AdminPromotion, PromotionStatus } from '@/api/adminTypes'
import type { Paged } from '@/api/types'
import DataTable from '@/components/admin/DataTable.vue'
import type { DataColumn } from '@/components/admin/DataTable.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { adminErrorMessage } from '@/admin/errors'
import { one, oneOf, withParam } from '@/admin/query'
import { usePage } from '@/composables/usePage'
import { usePageTitle } from '@/composables/usePageTitle'
import { formatDateTime } from '@/format'
import { t } from '@/i18n'
import ActiveChips from '@/components/ui/ActiveChips.vue'
import FilterFields from '@/components/ui/FilterFields.vue'
import { clearTarget, fieldChips } from '@/components/ui/filterFields'
import type { FilterField } from '@/components/ui/filterFields'

const STATUSES: readonly PromotionStatus[] = ['DRAFT', 'ACTIVE', 'ENDED']

const route = useRoute()
const router = useRouter()
const page = usePage()
usePageTitle(() => t.adminCatalog.promotions.title)

const status = computed(() => oneOf(route.query.status, STATUSES))
/** A message left by the page that sent us here (after a delete). Only known words. */
const notice = computed(() => (one(route.query.done) === 'deleted' ? t.adminCatalog.promotions.done.deleted : null))

const result = ref<Paged<AdminPromotion> | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
let seq = 0

async function load(): Promise<void> {
  const mine = ++seq
  loading.value = true
  error.value = null
  try {
    const r = await adminApi.promotions(status.value, page.value)
    if (mine === seq) result.value = r
  } catch (e) {
    if (mine === seq) error.value = adminErrorMessage(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}
watch([status, page], load, { immediate: true })

function setStatus(value: string): void {
  const query = withParam(route.query, 'status', value || undefined)
  delete query.done
  void router.push({ path: route.path, query })
}

const p = computed(() => t.adminCatalog.promotions)
const columns = computed<DataColumn[]>(() => [
  { key: 'sponsorName', label: p.value.cols.sponsor },
  { key: 'titleTr', label: p.value.cols.title },
  { key: 'startsAt', label: p.value.cols.startsAt },
  { key: 'endsAt', label: p.value.cols.endsAt },
  { key: 'status', label: p.value.cols.status },
])
function pillTone(s: PromotionStatus): string {
  return s === 'ACTIVE' ? 'ok' : ''
}

/** The select filters, written once: FilterFields draws the groups, the chips and "clear" come from the same list. */
const filterFields = computed<FilterField[]>(() => [
  {
    key: 'status',
    id: 'promo-status',
    name: p.value.status,
    value: status.value ?? '',
    test: 'filter-status',
    options: [...STATUSES.map((s) => ({ value: s, label: p.value.statuses[s] }))],
    set: (v) => setStatus(v),
  },
])
const chips = computed(() => fieldChips(filterFields.value, undefined))
function removeChip(key: string): void {
  filterFields.value.find((f) => f.key === key)?.set('')
}
function clearFilters(): void {
  void router.push(clearTarget(route.path, route.query, ['status']))
}
</script>

<template>
  <h1>{{ p.title }}</h1>
  <PageMessage kind="success" :message="notice" />
  <div class="bar">
    <form class="" role="search" :aria-label="p.filterLabel" @submit.prevent>
    <FilterFields :fields="filterFields" />
  </form>
  <ActiveChips :chips="chips" @remove="removeChip" @clear="clearFilters" />
    <RouterLink to="/admin/promotions/new" class="btn" data-test="new">{{ p.newButton }}</RouterLink>
  </div>

  <SkeletonRows v-if="loading && !result" :rows="5" />
  <ErrorState v-else-if="error" :message="error" @retry="load" />
  <template v-else-if="result">
    <EmptyState v-if="result.items.length === 0" :title="p.emptyTitle" :text="p.emptyText" />
    <DataTable
      v-else
      :columns="columns"
      :rows="result.items"
      :row-key="(r: AdminPromotion) => r.id"
      :first-to="(r: AdminPromotion) => `/admin/promotions/${r.id}`"
      :caption="p.listLabel"
    >
      <template #cell-startsAt="{ row }">{{ formatDateTime((row as AdminPromotion).startsAt) }}</template>
      <template #cell-endsAt="{ row }">{{ formatDateTime((row as AdminPromotion).endsAt) }}</template>
      <template #cell-status="{ row }">
        <span :class="['pill', pillTone((row as AdminPromotion).status)]"><span class="dot" aria-hidden="true" />{{ p.statuses[(row as AdminPromotion).status] ?? (row as AdminPromotion).status }}</span>
      </template>
    </DataTable>
    <PagerNav :total-pages="result.totalPages" />
  </template>
</template>

<style scoped>
.bar { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--s4); margin: var(--s4) 0; }
</style>
