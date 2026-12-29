<script setup lang="ts">
/**
 * Öğrenciler (docs/tabs/panel-students.md): the people of the kurum with filters (status, course, source) at the left, "Sırala" at the right and the name search
 * on a full row under them, all kept in the address (?q=&course=&status=&source=&sort=&page=). Reads are open on every plan; "Öğrenci ekle" needs
 * the plan feature STUDENT_MANAGEMENT.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { attendanceApi } from '@/api/attendance'
import { courseApi } from '@/api/courses'
import { courseJoinApi } from '@/api/courseJoins'
import { studentApi } from '@/api/students'
import type { CourseSummary, StudentCounts, StudentSort, StudentSummary } from '@/api/types'
import ListSearch from '@/components/panel/ListSearch.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import AttendanceExportAll from '@/components/panel/attendance/AttendanceExportAll.vue'
import StudentPlanNotice from '@/components/panel/student/StudentPlanNotice.vue'
import ActiveChips from '@/components/ui/ActiveChips.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import FilterFold from '@/components/ui/FilterFold.vue'
import FilterToggle from '@/components/ui/FilterToggle.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import SortSelect from '@/components/ui/SortSelect.vue'
import StatusText from '@/components/ui/StatusText.vue'
import { vStack } from '@/components/ui/stack'
import { flashText, takeFlash } from '@/auth/flash'
import { useNotice } from '@/composables/useNotice'
import { errorMessage, t } from '@/i18n'
import {
  hasStudentFilters,
  parseStudentFilters,
  STUDENT_SORTS,
  STUDENT_SOURCES,
  studentFilterQuery,
  toListParams,
} from '@/panel/studentForm'
import type { StudentFilters } from '@/panel/studentForm'
import { currentProvider } from '@/panel/currentProvider'
import { canManageStudents } from '@/panel/permissions'
import { useStudentPlan } from '@/panel/studentPlan'
import { useProviderId } from '@/panel/useProviderId'
import { useNothingToExport } from '@/panel/nothingToExport'

const route = useRoute()
const router = useRouter()
const pid = useProviderId()
const { notice, show } = useNotice()
const flash = takeFlash()
if (flash) show('success', flashText(flash))

const plan = useStudentPlan()
const canAdd = computed(() => plan.canWrite.value)
const showPlanNotice = computed(() => plan.planBlocked.value && canManageStudents(currentProvider.role.value))

const filters = computed<StudentFilters>(() => parseStudentFilters(route.query))
const filtered = computed(() => hasStudentFilters(filters.value))
/** Phone: Durum, Kurs and Kaynak sit behind the funnel; it is filled while any is set */
const STATUS_KEYS = ['ALL', 'ACTIVE', 'PASSIVE'] as const
type StatusKey = (typeof STATUS_KEYS)[number]
const statusFrom = (v: string): 'ACTIVE' | 'PASSIVE' | null => (v === 'ACTIVE' || v === 'PASSIVE' ? v : null)
/** Just the word: no count in brackets (owner 2026-12-24). */
function statusOption(key: StatusKey): string {
  return key === 'ALL' ? t.filterUi.all(t.students.list.statusLabel) : t.students.list.statuses[key]
}
const foldOpen = ref(false)
const foldFilled = computed(() => !!filters.value.course || !!filters.value.source || statusNow.value !== 'ALL' || filters.value.sort !== 'NAME_ASC')

const items = ref<StudentSummary[]>([])
const totalPages = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
const courses = ref<CourseSummary[]>([])
const pendingJoins = ref(0)
const exportOpen = ref(false)
const { nothing } = useNothingToExport(() => [pid.value], () => attendanceApi.any(pid.value!))
function onExportNotice(kind: 'success' | 'error', text: string): void {
  show(kind, text)
}
const counts = ref<StudentCounts | null>(null)
let token = 0
let countsToken = 0

async function load(): Promise<void> {
  const id = pid.value
  if (!id) return
  const mine = ++token
  state.value = 'loading'
  try {
    const res = await studentApi.list(id, toListParams(filters.value))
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

/** The numbers of the status tabs: one request with the filters of the list except the status (so they follow the search). A failure leaves the numbers out. */
async function loadCounts(): Promise<void> {
  const id = pid.value
  if (!id) return
  const mine = ++countsToken
  try {
    const f = filters.value
    const res = await studentApi.counts(id, { courseId: f.course || undefined, source: f.source ?? undefined, q: f.q || undefined })
    if (mine === countsToken) counts.value = res
  } catch {
    if (mine === countsToken) counts.value = null
  }
}

/** The course filter and the pending-joins note; both are extras, so a failure just leaves them out. */
async function loadExtras(): Promise<void> {
  const id = pid.value
  if (!id) return
  const [c, j] = await Promise.allSettled([courseApi.list(id, { size: 100, sort: 'NAME_ASC' }), courseJoinApi.count(id)])
  courses.value = c.status === 'fulfilled' ? c.value.items : []
  pendingJoins.value = j.status === 'fulfilled' ? j.value.pending : 0
}

onMounted(() => {
  void load()
  void loadExtras()
  void loadCounts()
})
watch(() => route.fullPath, load)
// The tab numbers depend on the search, the course and the source only, not on the status, the sort or the page.
watch(
  () => [filters.value.q, filters.value.course, filters.value.source].join('|'),
  () => void loadCounts(),
)
watch(pid, () => {
  void load()
  void loadExtras()
  void loadCounts()
})

// ---- the filters: each one applies at once and starts again on page 1 ----

function go(next: StudentFilters): void {
  void router.push({ path: '/panel/students', query: studentFilterQuery({ ...next, page: 1 }) })
}
/** The filters go, the order stays. */
function clear(): void {
  go({ q: '', course: '', status: null, source: null, sort: filters.value.sort, page: 1 })
}
function setStatus(status: 'ACTIVE' | 'PASSIVE' | null): void {
  go({ ...filters.value, status })
}
const statusNow = computed<'ALL' | 'ACTIVE' | 'PASSIVE'>(() => filters.value.status ?? 'ALL')
const summary = computed(() => (counts.value ? t.students.list.summary(counts.value.total, counts.value.byStatus.ACTIVE) : ''))

const sortOptions = computed(() => STUDENT_SORTS.map((k) => ({ value: k, label: t.students.list.sorts[k]! })))
const setSource = (v: string): void => go({ ...filters.value, source: STUDENT_SOURCES.find((x) => x === v) ?? null })
/** Only whether anything is set: the selects above already say what (ActiveChips `clear-only`). */
const activeChips = computed(() => (filtered.value ? [{ key: 'any', label: '' }] : []))

/** No student at all, not even a passive one: nothing to filter (owner 2026-12-27) */
const none = computed(() => empty.value && !filtered.value && counts.value?.total === 0)
const empty = computed(() => items.value.length === 0 && state.value === 'ready')
</script>

<template>
  <PageHeader :title="t.pages.panelStudents" :lead="summary">
    <button type="button" class="btn excel" :disabled="nothing" :aria-expanded="exportOpen" aria-controls="att-export-all" data-test="export-toggle" @click="exportOpen = !exportOpen">
      <AppIcon name="download" />{{ t.attendance.exportAll.open }}
    </button>
    <RouterLink v-if="canAdd" to="/panel/students/new" class="btn"><AppIcon name="plus" />{{ t.students.add }}</RouterLink>
  </PageHeader>

  <NoticeBar :notice="notice" />
  <div id="att-export-all">
    <AttendanceExportAll v-if="exportOpen && pid && !nothing" :provider-id="pid" :courses="courses" @notice="onExportNotice" />
  </div>
  <StudentPlanNotice v-if="showPlanNotice" />
  <p v-if="pendingJoins > 0" class="alert info" role="note" data-test="pending-joins">{{ t.students.pendingJoins(pendingJoins) }}</p>

  <!-- Filters left, Sırala right, the search on its own full row (owner 2026-12-27). On phones the selects sit behind the funnel. -->
  <div v-if="!none" class="list-tools">
    <FilterFold id="stu-fold" class="list-filters" :open="foldOpen">
      <div class="field">
        <label class="visually-hidden" for="stu-status">{{ t.students.list.statusLabel }}</label>
        <select id="stu-status" :value="statusNow" data-test="status-filter" @change="setStatus(statusFrom(($event.target as HTMLSelectElement).value))">
          <option v-for="key in STATUS_KEYS" :key="key" :value="key" :data-test="'status-' + key">{{ statusOption(key) }}</option>
        </select>
      </div>
      <div class="field">
        <label class="visually-hidden" for="stu-course">{{ t.students.list.courseLabel }}</label>
        <select id="stu-course" :value="filters.course" @change="go({ ...filters, course: ($event.target as HTMLSelectElement).value })">
          <option value="">{{ t.students.list.allCourses }}</option>
          <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </div>
      <div class="field">
        <label class="visually-hidden" for="stu-source">{{ t.students.list.sourceLabel }}</label>
        <select id="stu-source" :value="filters.source ?? ''" @change="setSource(($event.target as HTMLSelectElement).value)">
          <option value="">{{ t.students.list.allSources }}</option>
          <option v-for="src in STUDENT_SOURCES" :key="src" :value="src">{{ t.students.list.sources[src] }}</option>
        </select>
      </div>
      <ActiveChips clear-only :chips="activeChips" @clear="clear" />
      <SortSelect id="stu-sort" :label="t.students.list.sortLabel" :value="filters.sort" :options="sortOptions" data-test="sort" @change="(v) => go({ ...filters, sort: v as StudentSort })" />
    </FilterFold>
    <ListSearch id="stu-q" :value="filters.q" :label="t.students.list.searchLabel" :placeholder="t.students.list.searchPlaceholder" :button="t.students.list.search" @search="(v) => go({ ...filters, q: v })">
      <FilterToggle :filled="foldFilled" :expanded="foldOpen" controls="stu-fold" @click="foldOpen = !foldOpen" />
    </ListSearch>
  </div>

  <SkeletonRows v-if="state === 'loading'" :rows="4" />
  <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
  <EmptyState v-else-if="empty && !filtered" :title="t.students.list.emptyTitle" :text="t.students.list.emptyText" />
  <EmptyState v-else-if="empty" :title="t.students.list.emptyFilterTitle" :text="t.students.list.emptyFilterText" />
  <template v-else>
    <div class="table-frame">
      <table v-stack class="rows">
        <caption class="visually-hidden">{{ t.students.list.listLabel }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.students.list.cols.name }}</th>
            <th scope="col">{{ t.students.list.cols.age }}</th>
            <th scope="col">{{ t.students.list.cols.courses }}</th>
            <th scope="col">{{ t.students.list.cols.source }}</th>
            <th scope="col">{{ t.students.list.cols.inApp }}</th>
            <th scope="col">{{ t.students.list.cols.status }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in items" :key="s.id">
            <td class="name">
              <span class="person">
                
                <RouterLink :to="`/panel/students/${encodeURIComponent(s.id)}`" class="link">{{ s.firstName }} {{ s.lastName }}</RouterLink>
              </span>
            </td>
            <td>{{ s.age }}</td>
            <td class="courses">
              <span v-for="c in s.openCourses" :key="c.id" class="cname">{{ c.name }}</span>
              <template v-if="s.openCourses.length === 0">{{ t.students.list.noCourses }}</template>
            </td>
            <td>{{ t.students.list.sources[s.source] }}</td>
            <td>{{ s.linkedToAccount ? t.students.list.yes : t.students.list.no }}</td>
            <td data-test="status"><StatusText :kind="s.status === 'PASSIVE' ? 'passive' : 'active'" /></td>
          </tr>
        </tbody>
      </table>
    </div>
    <PagerNav :total-pages="totalPages" />
  </template>
</template>

<style scoped>
.rows td { white-space: nowrap; vertical-align: middle; }
.rows td.courses { white-space: normal; min-width: var(--w-col-s); color: var(--muted); }
.person { display: inline-flex; align-items: center; gap: var(--s3); }
.link { font-size: var(--fs-item); font-weight: var(--fw-label); }
.cname { display: inline-flex; align-items: center; gap: var(--s2); margin-inline-end: var(--s4); color: var(--ink); }
</style>
