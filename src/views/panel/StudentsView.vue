<script setup lang="ts">
/**
 * Öğrenciler (docs/tabs/panel-students.md): the people of the kurum with search and filters (course, status, source), by name,
 * all kept in the address (?q=&course=&status=&source=&page=). Reads are open on every plan; "Öğrenci ekle" needs
 * the plan feature STUDENT_MANAGEMENT.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { courseApi } from '@/api/courses'
import { courseJoinApi } from '@/api/courseJoins'
import { studentApi } from '@/api/students'
import type { CourseSummary, StudentCounts, StudentSummary } from '@/api/types'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import AttendanceExportAll from '@/components/panel/attendance/AttendanceExportAll.vue'
import StudentPlanNotice from '@/components/panel/student/StudentPlanNotice.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import StatusText from '@/components/ui/StatusText.vue'
import { flashText, takeFlash } from '@/auth/flash'
import { useNotice } from '@/composables/useNotice'
import { errorMessage, t } from '@/i18n'
import {
  hasStudentFilters,
  parseStudentFilters,
  STUDENT_SOURCES,
  studentFilterQuery,
  toListParams,
} from '@/panel/studentForm'
import type { StudentFilters } from '@/panel/studentForm'
import { currentProvider } from '@/panel/currentProvider'
import { canManageStudents } from '@/panel/permissions'
import { useStudentPlan } from '@/panel/studentPlan'
import { useProviderId } from '@/panel/useProviderId'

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

const items = ref<StudentSummary[]>([])
const totalPages = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
const courses = ref<CourseSummary[]>([])
const pendingJoins = ref(0)
const exportOpen = ref(false)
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

// ---- the search and filter form: applied with the Ara button or Enter, so a request is not sent for every key ----

const draft = ref({ q: '', course: '', source: '' as string, status: '' as string })
watch(
  filters,
  (f) => {
    draft.value = { q: f.q, course: f.course, source: f.source ?? '', status: f.status ?? '' }
  },
  { immediate: true },
)

function go(next: StudentFilters): void {
  void router.push({ path: '/panel/students', query: studentFilterQuery({ ...next, page: 1 }) })
}
function apply(): void {
  go({ ...filters.value, q: draft.value.q.trim(), course: draft.value.course, source: (STUDENT_SOURCES.find((s) => s === draft.value.source) ?? null), status: draft.value.status === 'ACTIVE' || draft.value.status === 'PASSIVE' ? draft.value.status : null })
}
function clear(): void {
  go({ q: '', course: '', status: null, source: null, page: 1 })
}
/** "Aktif (5)": the numbers come from the counts request and are left out when it fails. */
const statusOption = (key: 'ALL' | 'ACTIVE' | 'PASSIVE'): string => {
  const label = t.students.list.statuses[key]!
  const n = counts.value ? (key === 'ALL' ? counts.value.total : counts.value.byStatus[key]) : null
  return n === null ? label : `${label} (${n})`
}

const courseNames = (s: StudentSummary): string => s.openCourses.map((c) => c.name).join(', ')
const empty = computed(() => items.value.length === 0 && state.value === 'ready')
</script>

<template>
  <PageHeader :title="t.pages.panelStudents">
    <RouterLink v-if="canAdd" to="/panel/students/new" class="btn small"><AppIcon name="plus" />{{ t.students.add }}</RouterLink>
  </PageHeader>

  <NoticeBar :notice="notice" />
  <StudentPlanNotice v-if="showPlanNotice" />
  <p v-if="pendingJoins > 0" class="alert info" role="note" data-test="pending-joins">{{ t.students.pendingJoins(pendingJoins) }}</p>

  <form class="search field-row" role="search" novalidate @submit.prevent="apply">
    <div class="f f-q">
      <label for="stu-q">{{ t.students.list.searchLabel }}</label>
      <input id="stu-q" v-model="draft.q" type="search" maxlength="100" autocomplete="off" />
    </div>
    <div class="f">
      <label for="stu-course">{{ t.students.list.courseLabel }}</label>
      <select id="stu-course" v-model="draft.course">
        <option value="">{{ t.students.list.allCourses }}</option>
        <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.name }}</option>
      </select>
    </div>
    <div class="f">
      <label for="stu-source">{{ t.students.list.sourceLabel }}</label>
      <select id="stu-source" v-model="draft.source">
        <option value="">{{ t.students.list.allSources }}</option>
        <option v-for="s in STUDENT_SOURCES" :key="s" :value="s">{{ t.students.list.sources[s] }}</option>
      </select>
    </div>
    <div class="f">
      <label for="stu-status">{{ t.students.list.statusLabel }}</label>
      <select id="stu-status" v-model="draft.status" data-test="status-filter">
        <option value="">{{ statusOption('ALL') }}</option>
        <option value="ACTIVE">{{ statusOption('ACTIVE') }}</option>
        <option value="PASSIVE">{{ statusOption('PASSIVE') }}</option>
      </select>
    </div>
    <div class="btn-row actions">
      <button type="submit" class="btn secondary">{{ t.students.list.search }}</button>
      <button v-if="filtered" type="button" class="btn quiet" @click="clear">{{ t.students.list.clear }}</button>
    </div>
  </form>

  <SkeletonRows v-if="state === 'loading'" :rows="4" />
  <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
  <EmptyState v-else-if="empty && !filtered" :title="t.students.list.emptyTitle" :text="t.students.list.emptyText">
    <RouterLink v-if="canAdd" to="/panel/students/new" class="btn small"><AppIcon name="plus" />{{ t.students.add }}</RouterLink>
  </EmptyState>
  <EmptyState v-else-if="empty" :title="t.students.list.emptyFilterTitle" :text="t.students.list.emptyFilterText">
    <button type="button" class="btn secondary" @click="clear">{{ t.students.list.clear }}</button>
  </EmptyState>
  <template v-else>
    <div class="table-frame">
      <table class="rows">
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
              <RouterLink :to="`/panel/students/${encodeURIComponent(s.id)}`" class="link">{{ s.firstName }} {{ s.lastName }}</RouterLink>
            </td>
            <td>{{ s.age }}</td>
            <td class="courses">{{ courseNames(s) || t.students.list.noCourses }}</td>
            <td>{{ t.students.list.sources[s.source] }}</td>
            <td>{{ s.linkedToAccount ? t.students.list.yes : t.students.list.no }}</td>
            <td data-test="status"><StatusText :kind="s.status === 'PASSIVE' ? 'passive' : 'active'" /></td>
          </tr>
        </tbody>
      </table>
    </div>
    <PagerNav :total-pages="totalPages" />
  </template>

  <div class="excel-row">
    <button type="button" class="btn excel" :aria-expanded="exportOpen" aria-controls="att-export-all" data-test="export-toggle" @click="exportOpen = !exportOpen">
      <AppIcon name="download" />{{ t.attendance.exportAll.open }}
    </button>
  </div>
  <div id="att-export-all">
    <AttendanceExportAll v-if="exportOpen && pid" :provider-id="pid" :courses="courses" @notice="onExportNotice" />
  </div>
</template>

<style scoped>
/* Four fields share the row and "Ara" follows Durum, bottom-aligned; two columns on a narrow screen */
.search { display: grid; grid-template-columns: minmax(0, 1.3fr) repeat(3, minmax(0, 1fr)) auto; gap: var(--s3) var(--s4); margin-bottom: var(--s4); align-items: end; }
.search .f { min-width: 0; }
.excel-row { margin: var(--s4) 0; }
.search .f label { display: block; font-weight: var(--fw-label); margin-bottom: var(--s1); }
.search .f input, .search .f select { width: 100%; max-width: 100%; }
.search .actions { min-height: var(--target); flex-wrap: nowrap; }
@media (max-width: 899px) {
  .search { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .search .actions { grid-column: 1 / -1; }
}
.rows td { white-space: nowrap; vertical-align: middle; }
.rows td.courses { white-space: normal; min-width: 12rem; color: var(--muted); }
.link { font-size: var(--fs-item); font-weight: var(--fw-label); }
</style>
