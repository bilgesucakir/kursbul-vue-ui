<script setup lang="ts">
/**
 * Başvurular (docs/admin-panel.md 3.6): every application, newest first. Filters (status, type, from / to days, and the
 * provider or course that a link brought here) and the page live in the address. No email, phone or birth date in the list.
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { adminApi } from '@/api/admin'
import type { AdminApplicationItem } from '@/api/adminTypes'
import type { CourseType, Paged } from '@/api/types'
import DataTable from '@/components/admin/DataTable.vue'
import type { DataColumn } from '@/components/admin/DataTable.vue'
import DateRangeField from '@/components/ui/DateRangeField.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { adminErrorMessage } from '@/admin/errors'
import { oneDay, oneId, oneOf, withParam } from '@/admin/query'
import { usePage } from '@/composables/usePage'
import { usePageTitle } from '@/composables/usePageTitle'
import { formatDateTime } from '@/format'
import { t } from '@/i18n'
import ActiveChips from '@/components/ui/ActiveChips.vue'
import FilterFields from '@/components/ui/FilterFields.vue'
import { clearTarget, fieldChips } from '@/components/ui/filterFields'
import type { FilterField } from '@/components/ui/filterFields'

const STATUSES = ['SUBMITTED', 'IN_REVIEW', 'TRYOUT_PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'LEFT', 'REMOVED', 'COURSE_DELETED'] as const
const TYPES: readonly CourseType[] = ['SPORTS', 'ART', 'MUSIC', 'CRAFTS_HOBBIES', 'EDUCATION']

const route = useRoute()
const router = useRouter()
const page = usePage()
usePageTitle(() => t.adminCatalog.applications.title)

const status = computed(() => oneOf(route.query.status, STATUSES))
const type = computed(() => oneOf(route.query.type, TYPES))
const from = computed(() => oneDay(route.query.from))
const to = computed(() => oneDay(route.query.to))
const providerId = computed(() => oneId(route.query.providerId))
const courseId = computed(() => oneId(route.query.courseId))

const result = ref<Paged<AdminApplicationItem> | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
let seq = 0

async function load(): Promise<void> {
  const mine = ++seq
  loading.value = true
  error.value = null
  try {
    const r = await adminApi.applications(
      { status: status.value, type: type.value, from: from.value, to: to.value, providerId: providerId.value, courseId: courseId.value },
      page.value,
    )
    if (mine === seq) result.value = r
  } catch (e) {
    if (mine === seq) error.value = adminErrorMessage(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}
watch([status, type, from, to, providerId, courseId, page], load, { immediate: true })

function setParam(key: string, value: string | undefined): void {
  void router.push({ path: route.path, query: withParam(route.query, key, value) })
}

const range = computed({
  get: () => ({ from: from.value ?? '', to: to.value ?? '' }),
  set: (r: { from: string; to: string }) => {
    const query = withParam(withParam(route.query, 'from', r.from || undefined), 'to', r.to || undefined)
    void router.push({ path: route.path, query })
  },
})

const columns = computed<DataColumn[]>(() => [
  { key: 'submittedAt', label: t.adminCatalog.applications.cols.date },
  { key: 'courseName', label: t.adminCatalog.applications.cols.course },
  { key: 'providerName', label: t.adminCatalog.applications.cols.provider },
  { key: 'applicant', label: t.adminCatalog.applications.cols.applicant },
  { key: 'status', label: t.adminCatalog.applications.cols.status },
])

function pillTone(s: string): string {
  if (s === 'ACCEPTED') return 'ok'
  if (s === 'TRYOUT_PENDING') return 'warn'
  if (['REJECTED', 'WITHDRAWN', 'LEFT', 'REMOVED', 'COURSE_DELETED'].includes(s)) return 'bad'
  return '' // sent, in review: grey
}

/** The select filters, written once: FilterFields draws the groups, the chips and "clear" come from the same list. */
const filterFields = computed<FilterField[]>(() => [
  {
    key: 'status',
    id: 'app-status',
    name: t.adminCatalog.applications.status,
    value: status.value ?? '',
    test: 'filter-status',
    options: [...STATUSES.map((s) => ({ value: s, label: t.adminCatalog.applications.statuses[s] }))],
    set: (v) => setParam('status', v),
  },
  {
    key: 'type',
    id: 'app-type',
    name: t.adminCatalog.applications.type,
    value: type.value ?? '',
    test: 'filter-type',
    options: [...TYPES.map((s) => ({ value: s, label: t.courses.types[s] }))],
    set: (v) => setParam('type', v),
  },
])
const chips = computed(() => fieldChips(filterFields.value, undefined))
function removeChip(key: string): void {
  filterFields.value.find((f) => f.key === key)?.set('')
}
function clearFilters(): void {
  void router.push(clearTarget(route.path, route.query, ['status', 'type']))
}
</script>

<template>
  <h1>{{ t.adminCatalog.applications.title }}</h1>
  <form class="filters" role="search" :aria-label="t.adminCatalog.applications.filterLabel" @submit.prevent>
    <FormField width="range" :label="t.adminCatalog.applications.period" v-slot="f">
      <DateRangeField v-model="range" :id="f.id" :invalid="!!f.invalid" />
    </FormField>
    <FilterFields :fields="filterFields" />
  </form>
  <ActiveChips :chips="chips" @remove="removeChip" @clear="clearFilters" />
  <p v-if="providerId" class="muted" data-test="for-provider">
    {{ t.adminCatalog.applications.forProvider }}
    <button type="button" class="quiet small" @click="setParam('providerId', undefined)">{{ t.adminCatalog.clearFilter }}</button>
  </p>
  <p v-if="courseId" class="muted" data-test="for-course">
    {{ t.adminCatalog.applications.forCourse }}
    <button type="button" class="quiet small" @click="setParam('courseId', undefined)">{{ t.adminCatalog.clearFilter }}</button>
  </p>

  <SkeletonRows v-if="loading && !result" :rows="5" />
  <ErrorState v-else-if="error" :message="error" @retry="load" />
  <template v-else-if="result">
    <EmptyState v-if="result.items.length === 0" :title="t.adminCatalog.applications.emptyTitle" :text="t.adminCatalog.applications.emptyText" />
    <DataTable
      v-else
      :columns="columns"
      :rows="result.items"
      :row-key="(r: AdminApplicationItem) => r.id"
      :first-to="(r: AdminApplicationItem) => `/admin/applications/${r.id}`"
      :caption="t.adminCatalog.applications.listLabel"
    >
      <template #cell-submittedAt="{ row }">{{ formatDateTime((row as AdminApplicationItem).submittedAt) }}</template>
      <template #cell-applicant="{ row }">{{ (row as AdminApplicationItem).applicantFirstName }} {{ (row as AdminApplicationItem).applicantLastName }}</template>
      <template #cell-status="{ row }">
        <span :class="['pill', pillTone((row as AdminApplicationItem).status)]"><span class="dot" aria-hidden="true" />{{ t.adminCatalog.applications.statuses[(row as AdminApplicationItem).status] ?? (row as AdminApplicationItem).status }}</span>
      </template>
    </DataTable>
    <PagerNav :total-pages="result.totalPages" />
  </template>
</template>

<style scoped>
.filters { margin: var(--s4) 0; }
</style>
