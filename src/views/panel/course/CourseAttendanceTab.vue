<script setup lang="ts">
/**
 * Yoklama tab of one course (docs/tabs/panel-attendance.md, API doc 32): the yoklamas, newest first, paged, with an optional date
 * range and an optional student (?from=&to=&student=&page= in the address), "Yoklama al" and Excel'e aktar. With a student only the
 * yoklamas that hold a mark of that student are listed, each says whether he or she came, and a summary of that student's marks shows. Everything filters at once (ListTools). Reads and the export work on every plan; "Yoklama al"
 * needs the plan feature ATTENDANCE.
 */
import { LIST_SIZE } from '@/pageSize'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { attendanceApi } from '@/api/attendance'
import { studentApi } from '@/api/students'
import type { AttendanceCounts, AttendanceSummary, StudentSummary } from '@/api/types'
import AttendanceExport from '@/components/panel/attendance/AttendanceExport.vue'
import AttendancePlanNotice from '@/components/panel/attendance/AttendancePlanNotice.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import DateRangeField from '@/components/ui/DateRangeField.vue'
import ListTools from '@/components/ui/ListTools.vue'
import type { FilterField } from '@/components/ui/filterFields'
import PagerNav from '@/components/ui/PagerNav.vue'
import { vStack } from '@/components/ui/stack'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { flashText, takeFlash } from '@/auth/flash'
import { useNotice } from '@/composables/useNotice'
import { usePage } from '@/composables/usePage'
import { formatDay } from '@/format'
import { errorMessage, t } from '@/i18n'
import { shortTime } from '@/panel/attendanceTime'
import { useCourseEditor } from '@/panel/courseEditor'
import { currentProvider } from '@/panel/currentProvider'
import { canManageAttendance } from '@/panel/permissions'
import { useAttendancePlan } from '@/panel/studentPlan'
import { useProviderId } from '@/panel/useProviderId'

const PAGE_SIZE = LIST_SIZE
const DAY = /^\d{4}-\d{2}-\d{2}$/

const { course } = useCourseEditor()
const route = useRoute()
const router = useRouter()
const pid = useProviderId()
const page = usePage()
const plan = useAttendancePlan()
const { notice, show, focusTitle } = useNotice()
const flash = takeFlash()
if (flash) show('success', flashText(flash))

const courseId = computed(() => course.value?.id ?? null)
const base = computed(() => `/panel/courses/${encodeURIComponent(courseId.value ?? '')}/attendance`)
const canTake = computed(() => plan.canWrite.value)
const showPlanNotice = computed(() => plan.planBlocked.value && canManageAttendance(currentProvider.role.value))

const one = (v: unknown): string => {
  const s = Array.isArray(v) ? v[0] : v
  return typeof s === 'string' && DAY.test(s) ? s : ''
}
const from = computed(() => one(route.query.from))
const to = computed(() => one(route.query.to))
/** The id of the student filter; anything that is not a plain id is dropped. */
const student = computed(() => {
  const s = Array.isArray(route.query.student) ? route.query.student[0] : route.query.student
  return typeof s === 'string' && /^[0-9a-fA-F-]{8,40}$/.test(s) ? s : ''
})
const filtered = computed(() => from.value !== '' || to.value !== '' || student.value !== '')

const items = ref<AttendanceSummary[]>([])
const totalPages = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
let token = 0

async function load(): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  if (!id || !cid) return
  if (route.path.replace(/\/+$/, '') !== base.value) return // already on the way to another page
  const mine = ++token
  state.value = 'loading'
  try {
    const res = await attendanceApi.list(id, cid, { studentId: student.value || undefined, from: from.value, to: to.value, page: page.value - 1, size: PAGE_SIZE })
    if (mine !== token) return
    items.value = res.items
    totalPages.value = res.totalPages
    state.value = 'ready'
    void loadSummary(id, cid, mine)
  } catch (e) {
    if (mine !== token) return
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}
/** The summary of the chosen student (marks over the whole range, not only this page); a failure just leaves it out. */
const summary = ref<AttendanceCounts | null>(null)
async function loadSummary(id: string, cid: string, mine: number): Promise<void> {
  if (!student.value) {
    summary.value = null
    return
  }
  try {
    const res = await attendanceApi.summary(id, cid, { studentId: student.value, from: from.value, to: to.value })
    if (mine === token) summary.value = res
  } catch {
    if (mine === token) summary.value = null
  }
}

/** The students of the course for the filter (students with an open enrolment; at most 100). A failure leaves the filter out. */
const students = ref<StudentSummary[]>([])
async function loadStudents(): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  if (!id || !cid) return
  try {
    students.value = (await studentApi.list(id, { courseId: cid, sort: 'NAME_ASC', size: 100 })).items
  } catch {
    students.value = []
  }
}

onMounted(() => {
  void load()
  void loadStudents()
})
watch([() => route.fullPath, pid, courseId], load)
watch([pid, courseId], () => void loadStudents())

// ---- the filters: they work at once and are kept in the address ----

function go(f: string, tt: string, s = ''): void {
  const query: Record<string, string> = {}
  if (f) query.from = f
  if (tt) query.to = tt
  if (s) query.student = s
  void router.push({ path: base.value, query })
}
const range = computed({ get: () => ({ from: from.value, to: to.value }), set: (r) => go(r.from, r.to, student.value) })
const studentFields = computed<FilterField[]>(() => [
  {
    key: 'student', id: 'att-student', name: t.attendance.list.student, value: student.value, test: 'student', allLabel: t.attendance.list.allStudents,
    options: [
      ...students.value.map((s) => ({ value: s.id, label: `${s.firstName} ${s.lastName}` })),
      ...(student.value && !students.value.some((s) => s.id === student.value) ? [{ value: student.value, label: t.attendance.list.chosenStudent }] : []),
    ],
    set: (v) => go(from.value, to.value, v),
  },
])
// ---- the Excel part ----

const exportOpen = ref(false)
function onExportNotice(kind: 'success' | 'error', text: string): void {
  show(kind, text)
  void focusTitle()
}

const when = (s: AttendanceSummary) => `${formatDay(s.heldDate)} ${shortTime(s.heldTime)}`
/** An edit is shown only when it came after the creation (the two stamps of a new yoklama are the same moment). */
const edited = (s: AttendanceSummary) => Boolean(s.updatedByName) && new Date(s.updatedAt).getTime() - new Date(s.createdAt).getTime() > 1000
const who = (name: string | null) => name ?? t.attendance.list.deletedAccount
const empty = computed(() => items.value.length === 0 && state.value === 'ready')
</script>

<template>
  <div v-if="course && pid" class="attendance">
    <div class="head">
      <h2>{{ t.attendance.tab }}</h2>
      <div class="btn-row">
        <button type="button" class="btn excel" :aria-expanded="exportOpen" aria-controls="att-export-box" data-test="export-toggle" @click="exportOpen = !exportOpen">
          <AppIcon name="download" />{{ t.attendance.export.open }}
        </button>
        <RouterLink v-if="canTake" :to="`${base}/new`" class="btn" data-test="take"><AppIcon name="check-double" />{{ t.attendance.take }}</RouterLink>
      </div>
    </div>

    <NoticeBar :notice="notice" />
    <AttendancePlanNotice v-if="showPlanNotice" />

    <!-- no yoklama, no date range to choose (owner 2026-12-27) -->
    <ListTools v-if="items.length || filtered" id="att" :fields="students.length || student ? studentFields : []" :active="!!(from || to)" @clear="go('', '')">
      <div class="field">
        <label class="visually-hidden" for="att-range">{{ t.attendance.list.range }}</label>
        <DateRangeField id="att-range" v-model="range" :placeholder="t.attendance.list.range" />
      </div>
    </ListTools>

    <SkeletonRows v-if="state === 'loading'" :rows="4" />
    <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
    <EmptyState v-else-if="empty && !filtered" :title="t.attendance.list.emptyTitle" :text="canTake ? t.attendance.list.emptyText : t.attendance.list.emptyReadOnly">
      <RouterLink v-if="canTake" :to="`${base}/new`" class="btn"><AppIcon name="check-double" />{{ t.attendance.take }}</RouterLink>
    </EmptyState>
    <EmptyState v-else-if="empty" :title="t.attendance.list.emptyFilterTitle" :text="t.attendance.list.emptyFilterText" />
    <template v-else>
      <dl v-if="student && summary" class="summary" data-test="student-summary" :aria-label="t.attendance.list.studentSummary">
        <div class="tile tone-info"><dt>{{ t.students.attendance.sessions }}</dt><dd>{{ summary.sessionCount }}</dd></div>
        <div class="tile tone-ok"><dt>{{ t.students.attendance.present }}</dt><dd>{{ summary.presentCount }}</dd></div>
        <div class="tile tone-bad"><dt>{{ t.students.attendance.absent }}</dt><dd>{{ summary.absentCount }}</dd></div>
      </dl>
      <div class="table-frame">
        <table v-stack class="rows" data-test="sessions">
          <caption class="visually-hidden">{{ t.attendance.list.label }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ t.attendance.list.cols.when }}</th>
              <th v-if="student" scope="col">{{ t.attendance.list.student }}</th>
              <th scope="col" class="num">{{ t.students.attendance.present }}</th>
              <th scope="col" class="num">{{ t.students.attendance.absent }}</th>
              <th scope="col">{{ t.attendance.list.cols.by }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in items" :key="s.id" :data-test="`session-${s.id}`">
              <td><RouterLink :to="`${base}/${encodeURIComponent(s.id)}`" class="link when">{{ when(s) }}</RouterLink></td>
              <td v-if="student"><span v-if="s.studentPresent !== null && s.studentPresent !== undefined" :class="['pill', s.studentPresent ? 'ok' : 'bad']" data-test="student-mark">{{ s.studentPresent ? t.students.attendance.came : t.students.attendance.missed }}</span></td>
              <td class="num">{{ s.presentCount }}</td>
              <td class="num">{{ s.absentCount }}</td>
              <td class="muted">{{ who(s.createdByName) }}<span v-if="edited(s)" class="sub">{{ t.attendance.list.updatedBy(who(s.updatedByName)) }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
    <PagerNav v-if="state === 'ready' && !empty" :total-pages="totalPages" />

    <div id="att-export-box">
      <AttendanceExport v-if="exportOpen" :provider-id="pid" :course-id="course.id" :from="from" :to="to" @notice="onExportNotice" />
    </div>
  </div>
</template>

<style scoped>
.head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3) var(--s5); margin-bottom: var(--gap-block); }
.head h2 { margin: 0; font-size: var(--fs-item); }
/* owner 2026-12-24: Excel’e aktar and Yoklama al at the right end of the title row, in that order */
.head .btn-row { margin-left: auto; }
.summary { display: flex; flex-wrap: wrap; gap: var(--s2) var(--s5); margin: 0 0 var(--s3); }
.summary div { display: flex; align-items: baseline; gap: var(--s2); }
.summary dt { color: var(--muted); }
.summary dd { margin: 0; font-weight: var(--fw-label); font-variant-numeric: tabular-nums; }
.when { font-weight: var(--fw-label); }
.num { text-align: end; font-variant-numeric: tabular-nums; }
.sub { display: block; font-size: var(--fs-small); }
</style>
