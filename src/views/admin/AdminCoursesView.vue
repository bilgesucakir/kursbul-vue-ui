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
    <div class="form-field">
      <label for="crs-status" class="form-field-label">{{ t.adminRecords.courses.cols.status }}</label>
      <select id="crs-status" :value="status ?? ''" data-test="filter-status" @change="setFilter('status', ($event.target as HTMLSelectElement).value)">
        <option value="">{{ t.admin.all }}</option>
        <option v-for="s in STATUSES" :key="s" :value="s">{{ t.admin.reports.courseStatuses[s] }}</option>
      </select>
    </div>
    <div class="form-field">
      <label for="crs-type" class="form-field-label">{{ t.adminRecords.courses.cols.type }}</label>
      <select id="crs-type" :value="type ?? ''" data-test="filter-type" @change="setFilter('type', ($event.target as HTMLSelectElement).value)">
        <option value="">{{ t.admin.all }}</option>
        <option v-for="s in COURSE_TYPES" :key="s" :value="s">{{ t.courses.types[s] }}</option>
      </select>
    </div>
    <div class="form-field">
      <label for="crs-hold" class="form-field-label">{{ t.adminRecords.courses.cols.hold }}</label>
      <select id="crs-hold" :value="onHold === undefined ? '' : String(onHold)" data-test="filter-hold" @change="setFilter('onHold', ($event.target as HTMLSelectElement).value)">
        <option value="">{{ t.admin.all }}</option>
        <option value="true">{{ t.admin.yes }}</option>
        <option value="false">{{ t.admin.no }}</option>
      </select>
    </div>
    <button type="submit" class="btn secondary" data-test="search-submit">{{ t.adminRecords.courses.search }}</button>
  </form>
  <p v-if="providerId" class="muted" data-test="provider-filter">
    {{ t.adminRecords.courses.providerFilter }}
    <RouterLink :to="`/admin/providers/${providerId}`">{{ t.adminRecords.courses.openProvider }}</RouterLink>
    ·
    <button type="button" class="btn quiet small" @click="setFilter('providerId', '')">{{ t.admin.clear }}</button>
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
