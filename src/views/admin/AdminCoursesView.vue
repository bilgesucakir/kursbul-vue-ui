<script setup lang="ts">
/**
 * Kurslar (docs/admin-panel.md 3.5): every course, drafts, archived and held ones included. Filters (name search, status, type,
 * provider, on hold) and the page live in the address.
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { adminApi } from '@/api/admin'
import type { AdminCourseItem } from '@/api/adminTypes'
import type { CourseStatus, CourseType, Paged } from '@/api/types'
import DataTable from '@/components/admin/DataTable.vue'
import type { DataColumn } from '@/components/admin/DataTable.vue'
import ActiveChips from '@/components/ui/ActiveChips.vue'
import FilterFields from '@/components/ui/FilterFields.vue'
import MoreFilters from '@/components/ui/MoreFilters.vue'
import { clearTarget, fieldChips } from '@/components/ui/filterFields'
import type { FilterField } from '@/components/ui/filterFields'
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
import { COURSE_TYPES } from '@/panel/courseForm'

const STATUSES: CourseStatus[] = ['PUBLISHED', 'DRAFT', 'ARCHIVED']

const route = useRoute()
const router = useRouter()
const page = usePage()
usePageTitle(() => t.adminRecords.courses.title)
const notice = takeNotice()

const q = computed(() => oneQuery(route.query.q))
const status = computed(() => enumQuery(route.query.status, STATUSES))
const type = computed(() => enumQuery<CourseType>(route.query.type, COURSE_TYPES))
const providerId = computed(() => oneQuery(route.query.providerId))
const onHold = computed(() => boolQuery(route.query.onHold))

const result = ref<Paged<AdminCourseItem> | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
let seq = 0

async function load(): Promise<void> {
  const mine = ++seq
  loading.value = true
  error.value = null
  try {
    const r = await adminApi.courses({ q: q.value, status: status.value, type: type.value, providerId: providerId.value, onHold: onHold.value }, page.value)
    if (mine === seq) result.value = r
  } catch (e) {
    if (mine === seq) error.value = adminErrorMessage(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}
watch([q, status, type, providerId, onHold, page], load, { immediate: true })

function setFilter(key: 'q' | 'status' | 'type' | 'providerId' | 'onHold', value: string): void {
  const query = { ...route.query, [key]: value.trim() || undefined }
  delete query.page
  void router.push({ path: route.path, query })
}

/** The select filters, written once: FilterFields draws the groups, the chips and "clear" come from the same list. */
const holdOptions = computed(() => [
  { value: 'true', label: t.admin.yes },
  { value: 'false', label: t.admin.no },
])
const filterFields = computed<FilterField[]>(() => [
  {
    key: 'status', id: 'crs-status', name: t.adminRecords.courses.cols.status, value: status.value ?? '', test: 'filter-status',
    options: STATUSES.map((s) => ({ value: s, label: t.admin.reports.courseStatuses[s] })), set: (v) => setFilter('status', v),
  },
  {
    key: 'type', id: 'crs-type', name: t.adminRecords.courses.cols.type, value: type.value ?? '', test: 'filter-type',
    options: COURSE_TYPES.map((s) => ({ value: s, label: t.courses.types[s] })), set: (v) => setFilter('type', v),
  },
  {
    key: 'onHold', id: 'crs-hold', name: t.adminRecords.courses.cols.hold, value: onHold.value === undefined ? '' : String(onHold.value), test: 'filter-hold',
    options: holdOptions.value, set: (v) => setFilter('onHold', v),
  },
])
const chips = computed(() => fieldChips(filterFields.value, q.value))
function removeChip(key: string): void {
  if (key === 'q') setFilter('q', '')
  else filterFields.value.find((f) => f.key === key)?.set('')
}
function clearFilters(): void {
  void router.push(clearTarget(route.path, route.query, ['q', 'status', 'type', 'onHold']))
}

const search = ref(q.value ?? '')
watch(q, (v) => (search.value = v ?? ''))

const columns = computed<DataColumn[]>(() => [
  { key: 'name', label: t.adminRecords.courses.cols.name },
  { key: 'providerName', label: t.adminRecords.courses.cols.provider },
  { key: 'type', label: t.adminRecords.courses.cols.type },
  { key: 'status', label: t.adminRecords.courses.cols.status },
  { key: 'onAdminHold', label: t.adminRecords.courses.cols.hold },
  { key: 'acceptingApplications', label: t.adminRecords.courses.cols.accepting },
  { key: 'publiclyVisible', label: t.adminRecords.courses.cols.visible },
  { key: 'updatedAt', label: t.adminRecords.courses.cols.updated },
])
const yn = (v: boolean): string => (v ? t.admin.yes : t.admin.no)
</script>

<template>
  <h1>{{ t.adminRecords.courses.title }}</h1>
  <PageMessage kind="success" :message="notice" />
  <form class="field-row filters" role="search" :aria-label="t.adminRecords.courses.filterLabel" @submit.prevent="setFilter('q', search)">
    <div class="form-field">
      <label for="crs-q" class="form-field-label">{{ t.adminRecords.courses.searchLabel }}</label>
      <input id="crs-q" v-model="search" type="search" autocomplete="off" maxlength="100" data-test="filter-q" />
    </div>
    <button type="submit" class="btn" data-test="search-submit">{{ t.adminRecords.courses.search }}</button>
    <MoreFilters id="crs-more" :active="filterFields.some((f) => !!f.value)">
      <FilterFields :fields="filterFields" />
    </MoreFilters>
  </form>
  <ActiveChips :chips="chips" @remove="removeChip" @clear="clearFilters" />
  <p v-if="providerId" class="muted" data-test="provider-filter">
    {{ t.adminRecords.courses.providerFilter }}
    <RouterLink :to="`/admin/providers/${providerId}`">{{ t.adminRecords.courses.openProvider }}</RouterLink>
    ·
    <button type="button" class="btn quiet" @click="setFilter('providerId', '')">{{ t.admin.clear }}</button>
  </p>

  <SkeletonRows v-if="loading && !result" :rows="5" />
  <ErrorState v-else-if="error" :message="error" @retry="load" />
  <template v-else-if="result">
    <EmptyState v-if="result.items.length === 0" :title="t.adminRecords.courses.emptyTitle" :text="t.adminRecords.courses.emptyText" />
    <DataTable
      v-else
      :columns="columns"
      :rows="result.items"
      :row-key="(r: AdminCourseItem) => r.id"
      :first-to="(r: AdminCourseItem) => `/admin/courses/${r.id}`"
      :caption="t.adminRecords.courses.listLabel"
    >
      <template #cell-providerName="{ row }">
        <RouterLink :to="`/admin/providers/${(row as AdminCourseItem).providerId}`">{{ (row as AdminCourseItem).providerName }}</RouterLink>
      </template>
      <template #cell-type="{ row }">{{ t.courses.types[(row as AdminCourseItem).type] ?? (row as AdminCourseItem).type }}</template>
      <template #cell-status="{ row }">{{ t.admin.reports.courseStatuses[(row as AdminCourseItem).status] ?? (row as AdminCourseItem).status }}</template>
      <template #cell-onAdminHold="{ row }">{{ yn((row as AdminCourseItem).onAdminHold) }}</template>
      <template #cell-acceptingApplications="{ row }">{{ yn((row as AdminCourseItem).acceptingApplications) }}</template>
      <template #cell-publiclyVisible="{ row }">{{ yn((row as AdminCourseItem).publiclyVisible) }}</template>
      <template #cell-updatedAt="{ row }">{{ formatDate((row as AdminCourseItem).updatedAt) }}</template>
    </DataTable>
    <PagerNav :total-pages="result.totalPages" />
  </template>
</template>

<style scoped>
.filters { margin: var(--s4) 0 var(--s2); align-items: flex-end; }
</style>
