<script setup lang="ts">
/**
 * The list of applications a kurum received (docs/tabs/panel-applications.md section 1), for all courses or for one (`courseId`).
 * Course, status and sort are in the address (?course=&status=&sort=&page=), so back and shared links work. The default view is
 * "Yeni" (nobody of the kurum has opened it), oldest first, so nobody waits longest. Rows show a name, so the address never does.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { providerApplicationApi } from '@/api/applications'
import { courseApi } from '@/api/courses'
import type { ApplicationSort, CourseSummary, ProviderApplicationSummary } from '@/api/types'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import StatusText from '@/components/ui/StatusText.vue'
import { fullName, statusLabel } from '@/applications/display'
import {
  APPLICATION_SORTS,
  defaultSort,
  DEFAULT_PROVIDER_STATUS,
  isNarrowed,
  parseProviderFilters,
  PROVIDER_STATUS_FILTERS,
  providerFilterQuery,
  statusKind,
  toProviderListParams,
} from '@/applications/status'
import type { ProviderFilters, ProviderStatusFilter } from '@/applications/status'
import { formatDate, formatRelative } from '@/format'
import { errorMessage, t } from '@/i18n'

const props = defineProps<{ providerId: string; courseId?: string }>()
const route = useRoute()
const router = useRouter()

const oneCourse = computed(() => !!props.courseId)
const filters = computed<ProviderFilters>(() => {
  const f = parseProviderFilters(route.query)
  return oneCourse.value ? { ...f, course: '' } : f
})
const narrowed = computed(() => isNarrowed(filters.value))

const items = ref<ProviderApplicationSummary[]>([])
const totalPages = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
const courses = ref<CourseSummary[]>([])
let token = 0

async function load(): Promise<void> {
  const mine = ++token
  state.value = 'loading'
  try {
    const params = toProviderListParams(filters.value, !oneCourse.value)
    const res = props.courseId
      ? await providerApplicationApi.listForCourse(props.providerId, props.courseId, params)
      : await providerApplicationApi.list(props.providerId, params)
    if (mine !== token) return
    items.value = res.items
    totalPages.value = res.totalPages
    state.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}

/** The course filter is an extra: a failure leaves it with the ids it already has. */
async function loadCourses(): Promise<void> {
  if (oneCourse.value) return
  try {
    courses.value = (await courseApi.list(props.providerId, { size: 100, sort: 'NAME_ASC' })).items
  } catch {
    courses.value = []
  }
}

onMounted(() => void loadCourses())
watch(() => [route.fullPath, props.providerId, props.courseId], () => void load(), { immediate: true })

function go(next: ProviderFilters): void {
  void router.push({ path: route.path, query: providerFilterQuery({ ...next, page: 1 }) })
}
function onCourse(e: Event): void {
  go({ ...filters.value, course: (e.target as HTMLSelectElement).value })
}
/** A new status starts with that status's own sort (Yeni: oldest first, the rest: newest first). */
function onStatus(e: Event): void {
  const status = (PROVIDER_STATUS_FILTERS.find((s) => s === (e.target as HTMLSelectElement).value) ?? DEFAULT_PROVIDER_STATUS) as ProviderStatusFilter
  go({ ...filters.value, status, sort: defaultSort(status) })
}
function onSort(e: Event): void {
  const sort = (APPLICATION_SORTS.find((s) => s === (e.target as HTMLSelectElement).value) ?? defaultSort(filters.value.status)) as ApplicationSort
  go({ ...filters.value, sort })
}
function clear(): void {
  go({ course: '', status: DEFAULT_PROVIDER_STATUS, sort: defaultSort(DEFAULT_PROVIDER_STATUS), page: 1 })
}
function showAll(): void {
  go({ ...filters.value, status: 'ALL', sort: defaultSort('ALL') })
}

const statusOptionLabel = (s: ProviderStatusFilter): string => (s === 'NEW' ? t.panelApps.statusNew : s === 'ALL' ? t.panelApps.statusAll : statusLabel(s))
const ageText = (a: ProviderApplicationSummary): string => (a.courseType === 'EDUCATION' && a.applicantGrade !== null ? t.panelApps.gradeValue(a.applicantGrade) : t.panelApps.ageValue(a.applicantAge))
const empty = computed(() => items.value.length === 0 && state.value === 'ready')
const filterId = (n: string): string => `app-filter-${n}`
</script>

<template>
  <div class="filters" role="group" :aria-label="t.panelApps.filterLabel">
    <div v-if="!oneCourse">
      <label :for="filterId('course')">{{ t.panelApps.course }}</label>
      <select :id="filterId('course')" :value="filters.course" data-test="course-filter" @change="onCourse">
        <option value="">{{ t.panelApps.allCourses }}</option>
        <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.name }}</option>
      </select>
    </div>
    <div>
      <label :for="filterId('status')">{{ t.panelApps.status }}</label>
      <select :id="filterId('status')" :value="filters.status" data-test="status-filter" @change="onStatus">
        <option v-for="s in PROVIDER_STATUS_FILTERS" :key="s" :value="s">{{ statusOptionLabel(s) }}</option>
      </select>
    </div>
    <div>
      <label :for="filterId('sort')">{{ t.panelApps.sort }}</label>
      <select :id="filterId('sort')" :value="filters.sort" data-test="sort" @change="onSort">
        <option v-for="s in APPLICATION_SORTS" :key="s" :value="s">{{ t.panelApps.sorts[s] }}</option>
      </select>
    </div>
  </div>

  <SkeletonRows v-if="state === 'loading'" :rows="4" />
  <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
  <EmptyState v-else-if="empty && filters.status === 'NEW' && !filters.course" :title="t.panelApps.emptyNewTitle" :text="t.panelApps.emptyNewText" data-test="empty-new">
    <button type="button" class="btn secondary" @click="showAll">{{ t.panelApps.emptyNewAction }}</button>
  </EmptyState>
  <EmptyState v-else-if="empty && !narrowed" :title="t.panelApps.emptyTitle" :text="t.panelApps.emptyText" data-test="empty" />
  <EmptyState v-else-if="empty" :title="t.panelApps.emptyFilterTitle" :text="t.panelApps.emptyFilterText" data-test="empty-filter">
    <button type="button" class="btn secondary" @click="clear">{{ t.panelApps.clear }}</button>
  </EmptyState>
  <template v-else>
    <table class="rows">
      <caption class="visually-hidden">{{ t.panelApps.listLabel }}</caption>
      <thead>
        <tr>
          <th scope="col">{{ t.panelApps.cols.applicant }}</th>
          <th scope="col">{{ t.panelApps.cols.age }}</th>
          <th v-if="!oneCourse" scope="col">{{ t.panelApps.cols.course }}</th>
          <th scope="col">{{ t.panelApps.cols.status }}</th>
          <th scope="col">{{ t.panelApps.cols.date }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="a in items" :key="a.id" data-test="row">
          <td class="name">
            <RouterLink :to="`/panel/applications/${encodeURIComponent(a.id)}`" class="link" data-test="row-link">{{ fullName({ firstName: a.applicantFirstName, lastName: a.applicantLastName }) }}</RouterLink>
          </td>
          <td :data-label="t.panelApps.cols.age">{{ ageText(a) }}</td>
          <td v-if="!oneCourse" :data-label="t.panelApps.cols.course" class="course">{{ a.courseName }}</td>
          <td :data-label="t.panelApps.cols.status"><div class="status">
            <StatusText v-if="a.unseen" kind="new" data-test="row-new" />
            <StatusText :kind="statusKind(a.status)" data-test="row-status" />
          </div></td>
          <td :data-label="t.panelApps.cols.date"><time :datetime="a.submittedAt" :title="formatDate(a.submittedAt)">{{ formatRelative(a.submittedAt) }}</time></td>
        </tr>
      </tbody>
    </table>
    <PagerNav :total-pages="totalPages" />
  </template>
</template>

<style scoped>
.filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: var(--s3) var(--s4); margin-bottom: var(--s4); }
.filters label { display: block; font-weight: 600; margin-bottom: var(--s1); }
.filters select { width: 100%; }
.rows { width: 100%; border-collapse: collapse; }
.rows th { text-align: start; font-size: var(--fs-small); font-weight: 400; color: var(--muted); background: var(--sunk); padding: var(--s2) var(--s3); }
.rows td { padding: var(--s3); border-bottom: 1px solid var(--line); vertical-align: top; }
.name, .course { min-width: 0; overflow-wrap: anywhere; }
.link { display: inline-flex; align-items: center; min-height: var(--target); font-size: var(--fs-item); font-weight: 600; }
.status { display: flex; flex-direction: column; gap: var(--s1); }
@media (max-width: 699px) {
  .rows thead { display: none; }
  .rows, .rows tbody, .rows tr, .rows td { display: block; }
  .rows tr { border-bottom: 1px solid var(--line); padding: var(--s3) 0; }
  .rows td { border: 0; padding: var(--s1) 0; }
  .rows td[data-label]::before { content: attr(data-label) ': '; color: var(--muted); font-size: var(--fs-small); }
  .rows .status { flex-direction: row; flex-wrap: wrap; gap: var(--s1) var(--s3); }
}
</style>
