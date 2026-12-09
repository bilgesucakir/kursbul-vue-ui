<script setup lang="ts">
/**
 * Kurumlar (docs/admin-panel.md 3.4): every provider, inactive and hidden ones included. Filters (name search, active,
 * publicly visible, type) and the page live in the address. No email or phone in the list.
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { adminApi } from '@/api/admin'
import type { AdminProviderItem } from '@/api/adminTypes'
import type { Paged, ProviderType } from '@/api/types'
import DataTable from '@/components/admin/DataTable.vue'
import type { DataColumn } from '@/components/admin/DataTable.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { adminErrorMessage } from '@/admin/errors'
import { boolQuery, enumQuery, oneQuery, takeNotice } from '@/admin/records'
import { usePage } from '@/composables/usePage'
import { usePageTitle } from '@/composables/usePageTitle'
import { formatDate } from '@/format'
import { t } from '@/i18n'

const TYPES: ProviderType[] = ['CLUB', 'SCHOOL', 'MUNICIPALITY', 'INDIVIDUAL']

const route = useRoute()
const router = useRouter()
const page = usePage()
usePageTitle(() => t.adminRecords.providers.title)
const notice = takeNotice()

const q = computed(() => oneQuery(route.query.q))
const active = computed(() => boolQuery(route.query.active))
const visible = computed(() => boolQuery(route.query.visible))
const type = computed(() => enumQuery(route.query.type, TYPES))

const result = ref<Paged<AdminProviderItem> | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
let seq = 0

async function load(): Promise<void> {
  const mine = ++seq
  loading.value = true
  error.value = null
  try {
    const r = await adminApi.providers({ q: q.value, active: active.value, visible: visible.value, type: type.value }, page.value)
    if (mine === seq) result.value = r
  } catch (e) {
    if (mine === seq) error.value = adminErrorMessage(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}
watch([q, active, visible, type, page], load, { immediate: true })

function setFilter(key: 'q' | 'active' | 'visible' | 'type', value: string): void {
  const query = { ...route.query, [key]: value.trim() || undefined }
  delete query.page
  void router.push({ path: route.path, query })
}

const search = ref(q.value ?? '')
watch(q, (v) => (search.value = v ?? ''))

const columns = computed<DataColumn[]>(() => [
  { key: 'name', label: t.adminRecords.providers.cols.name },
  { key: 'providerType', label: t.adminRecords.providers.cols.type },
  { key: 'city', label: t.adminRecords.providers.cols.city },
  { key: 'active', label: t.adminRecords.providers.cols.active },
  { key: 'publiclyVisible', label: t.adminRecords.providers.cols.visible },
  { key: 'planCode', label: t.adminRecords.providers.cols.plan },
  { key: 'courseCount', label: t.adminRecords.providers.cols.courses, align: 'end' },
  { key: 'createdAt', label: t.adminRecords.providers.cols.created },
])
const yn = (v: boolean): string => (v ? t.admin.yes : t.admin.no)
</script>

<template>
  <h1>{{ t.adminRecords.providers.title }}</h1>
  <PageMessage kind="success" :message="notice" />
  <form class="field-row filters" role="search" :aria-label="t.adminRecords.providers.filterLabel" @submit.prevent="setFilter('q', search)">
    <div class="form-field">
      <label for="prov-q" class="form-field-label">{{ t.adminRecords.providers.searchLabel }}</label>
      <input id="prov-q" v-model="search" type="search" autocomplete="off" maxlength="100" data-test="filter-q" />
    </div>
    <div class="form-field">
      <label for="prov-type" class="form-field-label">{{ t.adminRecords.providers.cols.type }}</label>
      <select id="prov-type" :value="type ?? ''" data-test="filter-type" @change="setFilter('type', ($event.target as HTMLSelectElement).value)">
        <option value="">{{ t.admin.all }}</option>
        <option v-for="s in TYPES" :key="s" :value="s">{{ t.provider.types[s] }}</option>
      </select>
    </div>
    <div class="form-field">
      <label for="prov-active" class="form-field-label">{{ t.adminRecords.providers.cols.active }}</label>
      <select id="prov-active" :value="active === undefined ? '' : String(active)" data-test="filter-active" @change="setFilter('active', ($event.target as HTMLSelectElement).value)">
        <option value="">{{ t.admin.all }}</option>
        <option value="true">{{ t.admin.yes }}</option>
        <option value="false">{{ t.admin.no }}</option>
      </select>
    </div>
    <div class="form-field">
      <label for="prov-visible" class="form-field-label">{{ t.adminRecords.providers.cols.visible }}</label>
      <select id="prov-visible" :value="visible === undefined ? '' : String(visible)" data-test="filter-visible" @change="setFilter('visible', ($event.target as HTMLSelectElement).value)">
        <option value="">{{ t.admin.all }}</option>
        <option value="true">{{ t.admin.yes }}</option>
        <option value="false">{{ t.admin.no }}</option>
      </select>
    </div>
    <button type="submit" class="btn secondary" data-test="search-submit">{{ t.adminRecords.providers.search }}</button>
  </form>

  <SkeletonRows v-if="loading && !result" :rows="5" />
  <ErrorState v-else-if="error" :message="error" @retry="load" />
  <template v-else-if="result">
    <EmptyState v-if="result.items.length === 0" :title="t.adminRecords.providers.emptyTitle" :text="t.adminRecords.providers.emptyText" />
    <DataTable
      v-else
      :columns="columns"
      :rows="result.items"
      :row-key="(r: AdminProviderItem) => r.id"
      :first-to="(r: AdminProviderItem) => `/admin/providers/${r.id}`"
      :caption="t.adminRecords.providers.listLabel"
    >
      <template #cell-providerType="{ row }">{{ t.provider.types[(row as AdminProviderItem).providerType] ?? (row as AdminProviderItem).providerType }}</template>
      <template #cell-active="{ row }">{{ yn((row as AdminProviderItem).active) }}</template>
      <template #cell-publiclyVisible="{ row }">{{ yn((row as AdminProviderItem).publiclyVisible) }}</template>
      <template #cell-planCode="{ row }">{{ (row as AdminProviderItem).planCode ? (t.provider.membership.planNames[(row as AdminProviderItem).planCode!] ?? (row as AdminProviderItem).planCode) : t.admin.none }}</template>
      <template #cell-createdAt="{ row }">{{ formatDate((row as AdminProviderItem).createdAt) }}</template>
    </DataTable>
    <PagerNav :total-pages="result.totalPages" />
  </template>
</template>

<style scoped>
.filters { margin: var(--s4); margin-inline: 0; align-items: flex-end; }
</style>
