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

const STATES: readonly MembershipState[] = ['FREE_PERIOD', 'ACTIVE', 'GRACE', 'NONE']
const PLANS: readonly PlanFilter[] = ['STARTER', 'PRO', 'FREE_PERIOD']
const SOURCES: readonly MembershipSource[] = ['APP_STORE', 'GOOGLE_PLAY']

const route = useRoute()
const router = useRouter()
const page = usePage()
usePageTitle(() => t.adminCatalog.memberships.title)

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
</script>

<template>
  <h1>{{ m.title }}</h1>
  <form class="field-row filters" role="search" :aria-label="m.filterLabel" @submit.prevent>
    <div class="form-field">
      <label for="mem-state" class="form-field-label">{{ m.state }}</label>
      <select id="mem-state" :value="state ?? ''" data-test="filter-state" @change="setParam('state', ($event.target as HTMLSelectElement).value)">
        <option value="">{{ t.admin.all }}</option>
        <option v-for="s in STATES" :key="s" :value="s">{{ m.states[s] }}</option>
      </select>
    </div>
    <div class="form-field">
      <label for="mem-plan" class="form-field-label">{{ m.plan }}</label>
      <select id="mem-plan" :value="plan ?? ''" data-test="filter-plan" @change="setParam('plan', ($event.target as HTMLSelectElement).value)">
        <option value="">{{ t.admin.all }}</option>
        <option v-for="s in PLANS" :key="s" :value="s">{{ m.plans[s] }}</option>
      </select>
    </div>
    <div class="form-field">
      <label for="mem-source" class="form-field-label">{{ m.source }}</label>
      <select id="mem-source" :value="source ?? ''" data-test="filter-source" @change="setParam('source', ($event.target as HTMLSelectElement).value)">
        <option value="">{{ t.admin.all }}</option>
        <option v-for="s in SOURCES" :key="s" :value="s">{{ m.sources[s] }}</option>
      </select>
    </div>
  </form>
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
      <template #cell-planCode="{ row }">{{ (row as AdminMembershipItem).planCode ? (m.plans[(row as AdminMembershipItem).planCode!] ?? (row as AdminMembershipItem).planCode) : t.admin.none }}</template>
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
