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
import FilterFold from '@/components/ui/FilterFold.vue'
import FilterToggle from '@/components/ui/FilterToggle.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import StatusText from '@/components/ui/StatusText.vue'
import { vStack } from '@/components/ui/stack'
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
import { rotatingTone, typeTone } from '@/panel/typeTone'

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
const foldOpen = ref(false)
const foldFilled = computed(() => !!filters.value.course || !!filters.value.source || statusNow.value !== 'ALL')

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

// ---- the search and filter form: the name and the course / source are applied with Ara or Enter (so a request is not sent for every key); Durum switches at once ----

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
  go({ q: '', course: '', status: null, source: null, page: 1 })
}
function setStatus(status: 'ACTIVE' | 'PASSIVE' | null): void {
  go({ ...filters.value, status })
}
const statusNow = computed<'ALL' | 'ACTIVE' | 'PASSIVE'>(() => filters.value.status ?? 'ALL')
/** The numbers on the Durum switch come from the counts request and are left out when it fails. */
const statusCount = (key: 'ALL' | 'ACTIVE' | 'PASSIVE'): number | null => (counts.value ? (key === 'ALL' ? counts.value.total : counts.value.byStatus[key]) : null)
const summary = computed(() => (counts.value ? t.students.list.summary(counts.value.total, counts.value.byStatus.ACTIVE) : ''))

// "Daha fazla filtre": Kurs and Kaynak (pattern "Filter group"); open from the start when one of them is set
const courseName = computed(() => courses.value.find((c) => c.id === filters.value.course)?.name ?? '')
const sourceName = computed(() => (filters.value.source ? t.students.list.sources[filters.value.source] ?? '' : ''))
/** The chips of the filters that are set (pattern "Active filter"): each removes only itself. */
const activeChips = computed(() => {
  const f = filters.value
  const chips: { key: string; label: string; remove: () => void }[] = []
  if (f.q) chips.push({ key: 'q', label: f.q, remove: () => go({ ...f, q: '' }) })
  if (f.course) chips.push({ key: 'course', label: courseName.value || t.students.list.courseLabel, remove: () => go({ ...f, course: '' }) })
  if (f.source) chips.push({ key: 'source', label: sourceName.value, remove: () => go({ ...f, source: null }) })
  return chips
})

const typeById = computed(() => new Map(courses.value.map((c) => [c.id, c.type])))
const courseTone = (id: string): string => typeTone(typeById.value.get(id))
const initials = (s: StudentSummary): string => `${s.firstName.charAt(0)}${s.lastName.charAt(0)}`.toLocaleUpperCase('tr')
const empty = computed(() => items.value.length === 0 && state.value === 'ready')
</script>

<template>
  <PageHeader :title="t.pages.panelStudents" :lead="summary">
    <button type="button" class="btn excel" :aria-expanded="exportOpen" aria-controls="att-export-all" data-test="export-toggle" @click="exportOpen = !exportOpen">
      <AppIcon name="download" />{{ t.attendance.exportAll.open }}
    </button>
    <RouterLink v-if="canAdd" to="/panel/students/new" class="btn"><AppIcon name="plus" />{{ t.students.add }}</RouterLink>
  </PageHeader>

  <NoticeBar :notice="notice" />
  <div id="att-export-all">
    <AttendanceExportAll v-if="exportOpen && pid" :provider-id="pid" :courses="courses" @notice="onExportNotice" />
  </div>
  <StudentPlanNotice v-if="showPlanNotice" />
  <p v-if="pendingJoins > 0" class="alert info" role="note" data-test="pending-joins">{{ t.students.pendingJoins(pendingJoins) }}</p>

  <!-- Pattern "Filter bar": one search field with Ara (filled primary), Durum as the switch with its counts, the rest behind "Daha fazla filtre", the set filters as removable chips -->
  <form class="search" role="search" novalidate @submit.prevent="apply">
    <div class="search-row">
      <div class="f f-q">
        <label class="visually-hidden" for="stu-q">{{ t.students.list.searchLabel }}</label>
        <input id="stu-q" v-model="draft.q" type="search" maxlength="100" autocomplete="off" :placeholder="t.students.list.searchPlaceholder" />
      </div>
      <button type="submit" class="btn" data-test="search"><AppIcon name="search" />{{ t.students.list.search }}</button>
      <FilterToggle :filled="foldFilled" :expanded="foldOpen" controls="stu-fold" @click="foldOpen = !foldOpen" />
    </div>
    <!-- Durum, Kurs and Kaynak on one line on wide screens (owner, 2026-12-20); stacked on phones. No visible Kurs / Kaynak labels: "Tüm kurslar" / "Tüm kaynaklar" say it; screen readers still hear them -->
    <div class="filters-line">
    <div :class="['switch-row', { 'fold-open': foldOpen }]">
      <div class="seg" role="group" :aria-label="t.students.list.statusLabel" data-test="status-filter">
        <button
          v-for="key in (['ALL', 'ACTIVE', 'PASSIVE'] as const)"
          :key="key"
          type="button"
          :aria-pressed="statusNow === key"
          :data-test="'status-' + key"
          @click="setStatus(key === 'ALL' ? null : key)"
        >
          {{ t.students.list.statuses[key] }}<span v-if="statusCount(key) !== null" class="count-n"> {{ statusCount(key) }}</span>
        </button>
      </div>
    </div>
    <!-- Kurs and Kaynak listed side by side, always shown (owner, 2026-12-18: no "Daha fazla filtre" on kurum pages) -->
    <FilterFold id="stu-fold" class="plain-filters" :open="foldOpen">
      <div class="field">
        <label class="visually-hidden" for="stu-course">{{ t.students.list.courseLabel }}</label>
        <select id="stu-course" v-model="draft.course" @change="apply">
          <option value="">{{ t.students.list.allCourses }}</option>
          <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </div>
      <div class="field">
        <label class="visually-hidden" for="stu-source">{{ t.students.list.sourceLabel }}</label>
        <select id="stu-source" v-model="draft.source" @change="apply">
          <option value="">{{ t.students.list.allSources }}</option>
          <option v-for="s in STUDENT_SOURCES" :key="s" :value="s">{{ t.students.list.sources[s] }}</option>
        </select>
      </div>
    </FilterFold>
    </div>
    <div v-if="filtered" class="chips" role="group" :aria-label="t.filterUi.active" data-test="active-filters">
      <button v-for="chip in activeChips" :key="chip.key" type="button" class="chip removable" :aria-label="t.filterUi.remove(chip.label)" :data-test="'chip-' + chip.key" @click="chip.remove">
        {{ chip.label }}<AppIcon name="close" />
      </button>
      <button type="button" class="btn quiet" data-test="clear" @click="clear">{{ t.students.list.clear }}</button>
    </div>
  </form>

  <SkeletonRows v-if="state === 'loading'" :rows="4" />
  <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
  <EmptyState v-else-if="empty && !filtered" :title="t.students.list.emptyTitle" :text="t.students.list.emptyText">
    <RouterLink v-if="canAdd" to="/panel/students/new" class="btn"><AppIcon name="plus" />{{ t.students.add }}</RouterLink>
  </EmptyState>
  <EmptyState v-else-if="empty" :title="t.students.list.emptyFilterTitle" :text="t.students.list.emptyFilterText">
    <button type="button" class="btn secondary" @click="clear">{{ t.students.list.clear }}</button>
  </EmptyState>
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
                <span :class="['av', rotatingTone(s.id)]" aria-hidden="true">{{ initials(s) }}</span>
                <RouterLink :to="`/panel/students/${encodeURIComponent(s.id)}`" class="link">{{ s.firstName }} {{ s.lastName }}</RouterLink>
              </span>
            </td>
            <td>{{ s.age }}</td>
            <td class="courses">
              <span v-for="c in s.openCourses" :key="c.id" class="cname"><span :class="['tdot', courseTone(c.id)]" aria-hidden="true"></span>{{ c.name }}</span>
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
/* Pattern "Filter bar": search + Ara on one line, Durum switch and "Daha fazla filtre" under it, groups with space between them, chips under that */
.search { display: grid; gap: var(--gap-block); margin-bottom: var(--gap-block); }
.search-row { display: flex; gap: var(--s3); align-items: center; }
.search-row .f-q { flex: 1 1 auto; max-width: var(--w-field-search); min-width: 0; }
.search-row .f-q input { width: 100%; max-width: 100%; }
.switch-row { display: flex; flex-wrap: wrap; gap: var(--s3) var(--s4); align-items: center; }
.count-n { color: var(--faint); font-weight: var(--fw-regular); }
.fgroups { max-width: var(--w-form); }
.fgroup .fg-body select { width: 100%; }
.chips { align-items: center; }
.chips :deep(.icon) { width: var(--s4); height: var(--s4); }
.rows td { white-space: nowrap; vertical-align: middle; }
.rows td.courses { white-space: normal; min-width: var(--w-col-s); color: var(--muted); }
.person { display: inline-flex; align-items: center; gap: var(--s3); }
.av { flex: none; display: inline-grid; place-items: center; width: var(--size-avatar); height: var(--size-avatar); border-radius: 50%; background: color-mix(in srgb, var(--tc, var(--d3-action)) 30%, transparent); color: var(--ink); font-size: var(--fs-tag); font-weight: var(--fw-strong); }
.link { font-size: var(--fs-item); font-weight: var(--fw-label); }
.cname { display: inline-flex; align-items: center; gap: var(--s2); margin-inline-end: var(--s4); color: var(--ink); }
.filters-line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3) var(--s4); }
.filters-line > .plain-filters { flex: 1 1 auto; }
.seg .count-n { margin-inline-start: var(--s1); }
.plain-filters { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--s3); }
.plain-filters > .field { flex: 0 1 var(--w-field-short); min-width: 0; margin: 0; }
/* phones: the Durum switch is behind the funnel too (owner, 2026-12-18) */
@media (max-width: 599px) {
  .filters-line { flex-direction: column; align-items: stretch; }
  .switch-row:not(.fold-open) { display: none; }
}
</style>
