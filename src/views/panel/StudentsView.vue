<script setup lang="ts">
/**
 * Öğrenciler (docs/tabs/panel-students.md): the people of the kurum with search, filters (course, status, source) and a sort,
 * all kept in the address (?q=&course=&status=&source=&sort=&page=). Reads are open on every plan; "Öğrenci ekle" needs
 * the plan feature STUDENT_MANAGEMENT.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { courseApi } from '@/api/courses'
import { courseJoinApi } from '@/api/courseJoins'
import { studentApi } from '@/api/students'
import type { CourseSummary, StudentCounts, StudentSummary } from '@/api/types'
import FilterBar from '@/components/panel/FilterBar.vue'
import type { FilterItem } from '@/components/panel/FilterBar.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import AttendanceExportAll from '@/components/panel/attendance/AttendanceExportAll.vue'
import StudentPlanNotice from '@/components/panel/student/StudentPlanNotice.vue'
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

const draft = ref({ q: '', course: '', source: '' as string })
watch(
  filters,
  (f) => {
    draft.value = { q: f.q, course: f.course, source: f.source ?? '' }
  },
  { immediate: true },
)

function go(next: StudentFilters): void {
  void router.push({ path: '/panel/students', query: studentFilterQuery({ ...next, page: 1 }) })
}
function apply(): void {
  go({ ...filters.value, q: draft.value.q.trim(), course: draft.value.course, source: (STUDENT_SOURCES.find((s) => s === draft.value.source) ?? null) })
}
function clear(): void {
  go({ q: '', course: '', status: null, source: null, sort: filters.value.sort, page: 1 })
}
function onSort(e: Event): void {
  const sort = STUDENT_SORTS.find((s) => s === (e.target as HTMLSelectElement).value) ?? 'NAME_ASC'
  go({ ...filters.value, sort })
}

const statusLink = (status: StudentFilters['status']) => ({ path: '/panel/students', query: studentFilterQuery({ ...filters.value, status, page: 1 }) })
const statusItems = computed<FilterItem[]>(() => [
  { to: statusLink(null), label: t.students.list.statuses.ALL!, count: counts.value ? counts.value.total : null, current: filters.value.status === null },
  { to: statusLink('ACTIVE'), label: t.students.list.statuses.ACTIVE!, count: counts.value ? counts.value.byStatus.ACTIVE : null, current: filters.value.status === 'ACTIVE' },
  { to: statusLink('PASSIVE'), label: t.students.list.statuses.PASSIVE!, count: counts.value ? counts.value.byStatus.PASSIVE : null, current: filters.value.status === 'PASSIVE' },
])

const courseNames = (s: StudentSummary): string => s.openCourses.map((c) => c.name).join(', ')
const empty = computed(() => items.value.length === 0 && state.value === 'ready')
</script>

<template>
  <PageHeader :title="t.pages.panelStudents">
    <button type="button" class="btn secondary" :aria-expanded="exportOpen" aria-controls="att-export-all" data-test="export-toggle" @click="exportOpen = !exportOpen">
      {{ t.attendance.exportAll.open }}
    </button>
    <RouterLink v-if="canAdd" to="/panel/students/new" class="btn">{{ t.students.add }}</RouterLink>
  </PageHeader>

  <NoticeBar :notice="notice" />
  <div id="att-export-all">
    <AttendanceExportAll v-if="exportOpen && pid" :provider-id="pid" :courses="courses" @notice="onExportNotice" />
  </div>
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
    <div class="btn-row actions">
      <button type="submit" class="btn secondary">{{ t.students.list.search }}</button>
      <button v-if="filtered" type="button" class="btn quiet" @click="clear">{{ t.students.list.clear }}</button>
    </div>
  </form>

  <FilterBar :items="statusItems" :label="t.students.list.filterLabel">
    <div class="sort">
      <label for="stu-sort">{{ t.students.list.sortLabel }}</label>
      <select id="stu-sort" :value="filters.sort" @change="onSort">
        <option v-for="s in STUDENT_SORTS" :key="s" :value="s">{{ t.students.list.sorts[s] }}</option>
      </select>
    </div>
  </FilterBar>

  <SkeletonRows v-if="state === 'loading'" :rows="4" />
  <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
  <EmptyState v-else-if="empty && !filtered" :title="t.students.list.emptyTitle" :text="t.students.list.emptyText">
    <RouterLink v-if="canAdd" to="/panel/students/new" class="btn">{{ t.students.add }}</RouterLink>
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
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in items" :key="s.id">
            <td class="name">
              <RouterLink :to="`/panel/students/${encodeURIComponent(s.id)}`" class="link">{{ s.firstName }} {{ s.lastName }}</RouterLink>
              <StatusText v-if="s.status === 'PASSIVE'" kind="passive" class="passive" />
            </td>
            <td>{{ s.age }}</td>
            <td class="courses">{{ courseNames(s) || t.students.list.noCourses }}</td>
            <td>{{ t.students.list.sources[s.source] }}</td>
            <td>{{ s.linkedToAccount ? t.students.list.yes : t.students.list.no }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <PagerNav :total-pages="totalPages" />
  </template>
</template>

<style scoped>
.search { margin-bottom: var(--s4); }
.search .f label { display: block; font-weight: var(--fw-label); margin-bottom: var(--s1); }
.search .f input, .search .f select { width: var(--w-field-short); max-width: 100%; }
.search .f-q input { width: var(--w-field-range); }
.search .actions { min-height: var(--target); }
.sort { display: flex; align-items: center; gap: var(--s2); margin-inline-start: auto; }
.sort label { color: var(--muted); font-size: var(--fs-small); font-weight: var(--fw-label); }
.sort select { width: auto; min-height: var(--chip-h); padding-block: var(--s1); }
.rows td { white-space: nowrap; vertical-align: middle; }
.rows td.courses { white-space: normal; min-width: 12rem; color: var(--muted); }
.link { font-size: var(--fs-item); font-weight: var(--fw-label); }
.passive { margin-inline-start: var(--s2); }
</style>
