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
import type { CourseSummary, StudentSummary } from '@/api/types'
import FilterBar from '@/components/panel/FilterBar.vue'
import type { FilterItem } from '@/components/panel/FilterBar.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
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
let token = 0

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
})
watch(() => route.fullPath, load)
watch(pid, () => {
  void load()
  void loadExtras()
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
  { to: statusLink(null), label: t.students.list.statuses.ALL!, count: null, current: filters.value.status === null },
  { to: statusLink('ACTIVE'), label: t.students.list.statuses.ACTIVE!, count: null, current: filters.value.status === 'ACTIVE' },
  { to: statusLink('PASSIVE'), label: t.students.list.statuses.PASSIVE!, count: null, current: filters.value.status === 'PASSIVE' },
])

const courseNames = (s: StudentSummary): string => s.openCourses.map((c) => c.name).join(', ')
const empty = computed(() => items.value.length === 0 && state.value === 'ready')
</script>

<template>
  <PageHeader :title="t.pages.panelStudents">
    <RouterLink v-if="canAdd" to="/panel/students/new" class="btn">{{ t.students.add }}</RouterLink>
  </PageHeader>

  <NoticeBar :notice="notice" />
  <StudentPlanNotice v-if="showPlanNotice" />
  <p v-if="pendingJoins > 0" class="alert info" role="note" data-test="pending-joins">{{ t.students.pendingJoins(pendingJoins) }}</p>

  <form class="search" role="search" novalidate @submit.prevent="apply">
    <div class="field-q">
      <label for="stu-q">{{ t.students.list.searchLabel }}</label>
      <input id="stu-q" v-model="draft.q" type="search" maxlength="100" autocomplete="off" />
    </div>
    <div>
      <label for="stu-course">{{ t.students.list.courseLabel }}</label>
      <select id="stu-course" v-model="draft.course">
        <option value="">{{ t.students.list.allCourses }}</option>
        <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.name }}</option>
      </select>
    </div>
    <div>
      <label for="stu-source">{{ t.students.list.sourceLabel }}</label>
      <select id="stu-source" v-model="draft.source">
        <option value="">{{ t.students.list.allSources }}</option>
        <option v-for="s in STUDENT_SOURCES" :key="s" :value="s">{{ t.students.list.sources[s] }}</option>
      </select>
    </div>
    <div class="btn-row">
      <button type="submit" class="btn secondary">{{ t.students.list.search }}</button>
      <button v-if="filtered" type="button" class="btn quiet" @click="clear">{{ t.students.list.clear }}</button>
    </div>
  </form>

  <div class="bar">
    <FilterBar :items="statusItems" :label="t.students.list.filterLabel" />
    <div class="sort">
      <label for="stu-sort">{{ t.students.list.sortLabel }}</label>
      <select id="stu-sort" :value="filters.sort" @change="onSort">
        <option v-for="s in STUDENT_SORTS" :key="s" :value="s">{{ t.students.list.sorts[s] }}</option>
      </select>
    </div>
  </div>

  <SkeletonRows v-if="state === 'loading'" :rows="4" />
  <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
  <EmptyState v-else-if="empty && !filtered" :title="t.students.list.emptyTitle" :text="t.students.list.emptyText">
    <RouterLink v-if="canAdd" to="/panel/students/new" class="btn">{{ t.students.add }}</RouterLink>
  </EmptyState>
  <EmptyState v-else-if="empty" :title="t.students.list.emptyFilterTitle" :text="t.students.list.emptyFilterText">
    <button type="button" class="btn secondary" @click="clear">{{ t.students.list.clear }}</button>
  </EmptyState>
  <template v-else>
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
          <td :data-label="t.students.list.cols.age">{{ s.age }}</td>
          <td :data-label="t.students.list.cols.courses" class="courses">{{ courseNames(s) || t.students.list.noCourses }}</td>
          <td :data-label="t.students.list.cols.source">{{ t.students.list.sources[s.source] }}</td>
          <td :data-label="t.students.list.cols.inApp">{{ s.linkedToAccount ? t.students.list.yes : t.students.list.no }}</td>
        </tr>
      </tbody>
    </table>
    <PagerNav :total-pages="totalPages" />
  </template>
</template>

<style scoped>
.search { display: grid; grid-template-columns: minmax(0, 2fr) repeat(2, minmax(0, 1fr)); gap: var(--s3) var(--s4); align-items: end; margin-bottom: var(--s4); }
.search label { display: block; font-weight: 600; margin-bottom: var(--s1); }
.search input, .search select { width: 100%; }
.search .btn-row { grid-column: 1 / -1; }
.bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2) var(--s4); margin-bottom: var(--s3); }
.sort { display: flex; align-items: center; gap: var(--s2); }
.sort select { width: auto; }
.rows { width: 100%; border-collapse: collapse; }
.rows th { text-align: start; font-size: var(--fs-small); font-weight: 400; color: var(--muted); background: var(--sunk); padding: var(--s2) var(--s3); }
.rows td { padding: var(--s3); border-bottom: 1px solid var(--line); vertical-align: top; }
.name { min-width: 0; overflow-wrap: anywhere; }
.link { font-size: var(--fs-item); font-weight: 600; }
.passive { display: flex; margin-top: var(--s1); font-weight: 400; }
.courses { overflow-wrap: anywhere; }
@media (max-width: 699px) {
  .search { grid-template-columns: minmax(0, 1fr); }
  .rows thead { display: none; }
  .rows, .rows tbody, .rows tr, .rows td { display: block; }
  .rows tr { border-bottom: 1px solid var(--line); padding: var(--s3) 0; }
  .rows td { border: 0; padding: var(--s1) 0; }
  .rows td[data-label]::before { content: attr(data-label) ': '; color: var(--muted); font-size: var(--fs-small); }
}
</style>
