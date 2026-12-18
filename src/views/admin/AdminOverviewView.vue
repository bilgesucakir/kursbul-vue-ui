<script setup lang="ts">
/** Genel bakış (docs/admin-panel.md 3.1): counts only, in words and small tables. The open-report count links to Şikayetler. */
import { computed, onMounted, ref } from 'vue'
import { adminApi } from '@/api/admin'
import type { AdminOverview } from '@/api/adminTypes'
import DataTable from '@/components/admin/DataTable.vue'
import type { DataColumn } from '@/components/admin/DataTable.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { adminErrorMessage } from '@/admin/errors'
import { usePageTitle } from '@/composables/usePageTitle'
import { t } from '@/i18n'

interface Row {
  key: string
  what: string
  count: number
}

const data = ref<AdminOverview | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
usePageTitle(() => t.admin.overview.title)

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    data.value = await adminApi.overview()
  } catch (e) {
    error.value = adminErrorMessage(e)
  } finally {
    loading.value = false
  }
}
onMounted(load)

const columns = computed<DataColumn[]>(() => [
  { key: 'what', label: t.admin.overview.what },
  { key: 'count', label: t.admin.overview.count, align: 'end' },
])

/** The rows of a map from the API, labelled with our own words; a key we have no word for is left out. */
function rows(map: Record<string, number>, labels: Record<string, string>): Row[] {
  return Object.keys(labels).map((k) => ({ key: k, what: labels[k]!, count: map[k] ?? 0 }))
}

const accountsByType = computed(() => rows(data.value?.accountsByType ?? {}, t.admin.overview.types))
const accountsByStatus = computed(() => rows(data.value?.accountsByStatus ?? {}, t.admin.overview.statuses))
const providers = computed(() => rows(data.value?.providers ?? {}, t.admin.overview.providerKeys))
const courses = computed<Row[]>(() => [
  ...rows(data.value?.coursesByStatus ?? {}, t.admin.overview.courseKeys),
  { key: 'onHold', what: t.admin.overview.onHold, count: data.value?.coursesOnAdminHold ?? 0 },
])
const applications = computed<Row[]>(() => [{ key: 'last30', what: t.admin.overview.applicationsLast30, count: data.value?.applicationsLast30Days ?? 0 }])

const tables = computed(() => [
  { id: 'accounts-type', heading: t.admin.overview.accounts, sub: t.admin.overview.accountsByType, rows: accountsByType.value },
  { id: 'accounts-status', heading: null, sub: t.admin.overview.accountsByStatus, rows: accountsByStatus.value },
  { id: 'providers', heading: t.admin.overview.providers, sub: null, rows: providers.value },
  { id: 'courses', heading: t.admin.overview.courses, sub: null, rows: courses.value },
  { id: 'applications', heading: t.admin.overview.applications, sub: null, rows: applications.value },
])
</script>

<template>
  <h1>{{ t.admin.overview.title }}</h1>
  <SkeletonRows v-if="loading" :rows="4" />
  <ErrorState v-else-if="error" :message="error" @retry="load" />
  <template v-else-if="data">
    <p class="open-reports" data-test="open-reports">
      <RouterLink v-if="data.openReports > 0" :to="{ path: '/admin/reports', query: { status: 'OPEN' } }">{{ t.admin.overview.openReportsLink(data.openReports) }}</RouterLink>
      <template v-else>{{ t.admin.overview.noOpenReports }}</template>
    </p>
    <section v-for="s in tables" :key="s.id" class="group">
      <h2 v-if="s.heading">{{ s.heading }}</h2>
      <h3 v-if="s.sub" class="sub">{{ s.sub }}</h3>
      <DataTable :columns="columns" :rows="s.rows" :row-key="(r: Row) => r.key" :caption="s.sub ?? s.heading ?? ''" />
    </section>
  </template>
</template>

<style scoped>
.open-reports { margin: var(--s3) 0 var(--s5); font-size: var(--fs-item); font-weight: var(--fw-label); }
.group { max-width: var(--w-form); margin-bottom: var(--s5); }
.group h2 { margin-bottom: var(--s2); }
.sub { font-size: var(--fs-text); color: var(--muted); margin: 0 0 var(--s1); }
</style>
