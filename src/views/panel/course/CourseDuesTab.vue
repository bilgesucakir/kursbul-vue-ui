<script setup lang="ts">
/**
 * Aidat tab of one course (docs/tabs/panel-dues.md, API doc 33 section 8c): the one place where payments are entered (owner, 2026-12-27; the menu page
 * Aidat only shows them and sends people here with ?student=). A table: one line per student, one column per period (six at a time, arrows for the others). Tick what was paid,
 * change the amount or the payment date, add a note, and one Kaydet at the bottom saves every student and period together. A month course can tick one month for
 * everybody; a term course picks its months (?period=&end=) and a lesson course its date in the filter line. Kursbul only records: nothing is charged, nothing is a debt.
 * Reads and the Excel file work on every plan; saving needs the plan feature DUES. A free course only lists its old payments.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { duesApi } from '@/api/dues'
import type { DuesRecord, DuesReminder, DuesStudent, DuesStudentsView, DuesWindow } from '@/api/types'
import DuesLessonDate from '@/components/panel/dues/DuesLessonDate.vue'
import DuesPlanNotice from '@/components/panel/dues/DuesPlanNotice.vue'
import DuesReminderSection from '@/components/panel/dues/DuesReminder.vue'
import DuesWindowSection from '@/components/panel/dues/DuesWindow.vue'
import DuesStudentRow from '@/components/panel/dues/DuesStudentRow.vue'
import ExportForm from '@/components/panel/ExportForm.vue'
import ListTools from '@/components/ui/ListTools.vue'
import type { FilterField } from '@/components/ui/filterFields'
import SortSelect from '@/components/ui/SortSelect.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { vStack } from '@/components/ui/stack'
import StatusText from '@/components/ui/StatusText.vue'
import { useNotice } from '@/composables/useNotice'
import { formatDay, formatLira, formatMonth } from '@/format'
import { errorMessage, t } from '@/i18n'
import { LIST_SIZE } from '@/pageSize'
import { turkishNow } from '@/panel/attendanceTime'
import { useCourseEditor } from '@/panel/courseEditor'
import { currentProvider } from '@/panel/currentProvider'
import { columnKey, columnsOf, currentPeriod, draftSum, columnGroups, currentGroup, hasUnpaid, isFuture, periodKey, SHOWN_COLUMNS } from '@/panel/duesEntry'
import type { DuesDraft } from '@/panel/duesEntry'
import { checkPaidOn, decideAmount, formatAmountInput, NOTE_MAX, noteToSend, noteTooLong } from '@/panel/duesForm'
import { duesErrorMessage } from '@/panel/duesErrors'
import { endMonths, MAX_PERIODS, movedEnd, normalizePeriod, periodWords, pickerKind, startMonths, termRange } from '@/panel/duesPeriod'
import { canManageStudents } from '@/panel/permissions'
import { useDuesPlan } from '@/panel/studentPlan'
import { amountText, paidOnText } from '@/panel/useDuesFields'
import { useProviderId } from '@/panel/useProviderId'
import { useNothingToExport } from '@/panel/nothingToExport'

const { course } = useCourseEditor()
const route = useRoute()
const router = useRouter()
const pid = useProviderId()
const plan = useDuesPlan()
const { notice, show, clear, focusTitle } = useNotice()

const courseId = computed(() => course.value?.id ?? null)
const base = computed(() => `/panel/courses/${encodeURIComponent(courseId.value ?? '')}/dues`)
const isFree = computed(() => !!course.value && (course.value.free || !course.value.billingPeriod))
const readOnlyFree = computed(() => isFree.value || data.value?.courseFree === true)
const billing = computed(() => data.value?.billingPeriod ?? course.value?.billingPeriod ?? null)
const canWrite = computed(() => plan.canWrite.value)
const showPlanNotice = computed(() => plan.planBlocked.value && canManageStudents(currentProvider.role.value))
const showReminder = computed(() => !readOnlyFree.value && billing.value === 'MONTHLY')
const showWindow = computed(() => !readOnlyFree.value && billing.value === 'ONE_TIME')

const one = (v: unknown): string => {
  const s = Array.isArray(v) ? v[0] : v
  return typeof s === 'string' ? s : ''
}
/** A term or a lesson has no calendar: the person says which date the payment is for. */
const picksDate = computed(() => pickerKind(billing.value) === 'date')
const today = computed(() => data.value?.today ?? turkishNow().date)
const term = computed(() => (billing.value === 'PER_TERM' ? termRange(one(route.query.period) || today.value, one(route.query.end), today.value) : null))
const chosen = computed(() => term.value?.start ?? (picksDate.value ? normalizePeriod(billing.value, one(route.query.period)) ?? today.value : null))
/** The student somebody came for ("Aidat gir" on the Aidat page): first in the list, with a frame. */
const wanted = computed(() => one(route.query.student))

// ---- loading ----

const data = ref<DuesStudentsView | null>(null)
/** The old payments of a course that became free. */
const oldRecords = ref<DuesRecord[]>([])
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
let token = 0

async function load(quiet = false): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  if (!id || !cid) return
  if (route.path.replace(/\/+$/, '') !== base.value) return // already on the way to another page
  const mine = ++token
  if (!quiet) state.value = 'loading'
  try {
    const res = await (term.value ? duesApi.students(id, cid, term.value.start, term.value.end) : duesApi.students(id, cid, picksDate.value ? chosen.value : null))
    const old = res.courseFree ? (await duesApi.course(id, cid)).records : []
    if (mine !== token) return
    // Nobody chose months yet: open on the term that is running, when payments were entered for it.
    const running = term.value && !one(route.query.period) ? res.students.flatMap((s) => s.periods).find((p) => p.paid && p.start! < p.end! && p.start! <= res.today && p.end! >= res.today) : null
    if (running && (running.start !== chosen.value || running.end !== term.value?.end)) {
      await router.replace({ path: base.value, query: { ...route.query, period: running.start, end: running.end } })
      return
    }
    data.value = res
    oldRecords.value = old
    prune()
    state.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}
onMounted(() => void load())
watch([pid, courseId, isFree], () => {
  data.value = null
  drafts.value = {}
  void load()
})
watch(() => [one(route.query.period), one(route.query.end)].join(), () => {
  drafts.value = {}
  void load()
})
const goPeriod = (period: string, end: string | null): void => void router.push({ path: base.value, query: end ? { period, end } : { period } })
/** Which months (per term), as filters after the first one: always set, so they are views, not a narrowing (owner 2026-12-28). */
const termFields = computed<FilterField[]>(() => {
  const range = term.value
  if (!range) return []
  const months = (prefix: string, days: string[]) => days.map((d) => ({ value: d, label: t.filterUi.named(prefix, formatMonth(d)) }))
  return [
    {
      key: 'period', id: 'dues-term-start', name: t.dues.period.termStart, value: range.start, view: true, test: 'term-start',
      options: months(t.dues.period.start, startMonths(range.start, today.value)), set: (v) => goPeriod(v, movedEnd(range.start, range.end, v)),
    },
    {
      key: 'end', id: 'dues-term-end', name: t.dues.period.termEnd, value: range.end, view: true, test: 'term-end',
      options: months(t.dues.period.end, endMonths(range.start)), set: (v) => goPeriod(range.start, v),
    },
  ]
})
const picksLesson = computed(() => billing.value === 'PER_SESSION')
function onReminder(r: DuesReminder): void {
  if (data.value) data.value = { ...data.value, reminder: r }
}
function onWindow(w: DuesWindow): void {
  if (data.value) data.value = { ...data.value, paymentWindow: w }
}

// ---- the list ----

const onlyUnpaid = ref(false)
const search = ref('')
const sort = ref('NAME_ASC')
const sortOptions = computed(() => ['NAME_ASC', 'NAME_DESC'].map((k) => ({ value: k, label: t.students.list.sorts[k]! })))
const showFields = computed<FilterField[]>(() => [
  {
    key: 'show', id: 'dues-entry-show', name: t.dues.entry.show, value: onlyUnpaid.value ? 'unpaid' : '', test: 'only-unpaid', allLabel: t.dues.entry.allStudents,
    options: [{ value: 'unpaid', label: t.dues.entry.onlyUnpaid }], set: (v) => (onlyUnpaid.value = v === 'unpaid'),
  },
  ...termFields.value,
])
function clearFilters(): void {
  onlyUnpaid.value = false
  search.value = ''
}
const page = ref(1)
const students = computed(() => data.value?.students ?? [])
const fullName = (r: { firstName: string; lastName: string }) => `${r.firstName} ${r.lastName}`
const lower = (s: string) => s.toLocaleLowerCase('tr-TR')
/** The period columns in groups of six; the one with today's period first. null = not moved by hand. */
const columns = computed(() => (billing.value ? columnsOf(billing.value, students.value) : []))
const groups = computed(() => columnGroups(columns.value))
const moved = ref<number | null>(null)
const group = computed(() => Math.max(0, Math.min(groups.value.length - 1, moved.value ?? currentGroup(columns.value, billing.value === 'YEARLY' ? today.value.slice(0, 4) : today.value))))
const shownColumns = computed(() => groups.value[group.value] ?? [])
/** "Temmuz 2026 – Aralık 2026": the periods on screen, between the arrows. */
const rangeText = computed(() => [...new Set([shownColumns.value[0], shownColumns.value.at(-1)])].map((c) => columnName(c ?? '')).join(' – '))
/** Where each term on screen ends. */
const ends = computed(() => new Map(students.value.flatMap((s) => s.periods.map((p) => [p.start, p.end] as const))))
const columnName = (key: string): string => (billing.value === 'YEARLY' ? key : periodWords(billing.value, key === 'once' ? null : key, null, ends.value.get(key)))
/** Unpaid periods before the first column on screen: said under the table, so nothing old stays hidden. */
const earlierUnpaid = computed(() =>
  students.value.reduce((n, s) => n + s.periods.filter((p) => !p.paid && !isFuture(p, today.value) && billing.value && columns.value.indexOf(columnKey(billing.value, p)) < group.value * SHOWN_COLUMNS).length, 0),
)
const matching = computed(() => {
  const list = students.value.filter(
    (s) => (!onlyUnpaid.value || (billing.value && hasUnpaid(billing.value, s, today.value, shownColumns.value)) || drafts.value[s.studentId]) && lower(fullName(s)).includes(lower(search.value)),
  )
  list.sort((a, b) => fullName(a).localeCompare(fullName(b), 'tr-TR') * (sort.value === 'NAME_DESC' ? -1 : 1))
  const at = list.findIndex((s) => s.studentId === wanted.value)
  return at > 0 ? [list[at]!, ...list.slice(0, at), ...list.slice(at + 1)] : list
})
const totalPages = computed(() => Math.ceil(matching.value.length / LIST_SIZE))
const rows = computed(() => matching.value.slice((page.value - 1) * LIST_SIZE, page.value * LIST_SIZE))
watch([onlyUnpaid, search, sort, group], () => (page.value = 1))
watch(totalPages, (n) => {
  if (page.value > n) page.value = Math.max(1, n)
})
/** How many paid the period of today (or the chosen date), over all students. */
const status = computed(() => {
  const now = students.value.map((s) => currentPeriod(s, today.value, chosen.value)).filter((p) => p !== undefined)
  const paid = now.filter((p) => p.paid).length
  return t.dues.entry.status(paid, now.length - paid)
})

const oldPeriod = (r: DuesRecord) => periodWords(r.billingPeriod, r.periodStart, r.periodLabel, r.periodEnd)

// ---- ticking ----

const drafts = ref<Record<string, DuesDraft>>({})
const sum = computed(() => draftSum(drafts.value))

function toggle(s: DuesStudent, key: string, on: boolean): void {
  const old = drafts.value[s.studentId]
  const periods = on ? [...new Set([...(old?.periods ?? []), key])].sort() : (old?.periods ?? []).filter((k) => k !== key)
  if (periods.length === 0) {
    const { [s.studentId]: _gone, ...rest } = drafts.value
    drafts.value = rest
    return
  }
  const fresh = { amount: s.amount !== null ? formatAmountInput(s.amount) : '', note: '', paidOn: today.value, amountError: '', noteError: '', paidOnError: '' }
  drafts.value = { ...drafts.value, [s.studentId]: { ...(old ?? fresh), periods, error: '' } }
}
function edit(id: string, part: Partial<DuesDraft>): void {
  const d = drafts.value[id]
  if (d) drafts.value = { ...drafts.value, [id]: { ...d, ...part } }
}
/** After a reload: what was paid meanwhile (or is gone) is no longer ticked. */
function prune(): void {
  const next: Record<string, DuesDraft> = {}
  for (const s of students.value) {
    const d = drafts.value[s.studentId]
    const periods = d?.periods.filter((k) => s.periods.some((p) => periodKey(p) === k && !p.paid)) ?? []
    if (d && periods.length) next[s.studentId] = { ...d, periods }
  }
  drafts.value = next
}
const dropAll = (): void => {
  drafts.value = {}
}

/** "Hepsini seç" ticks only what is on screen: this page of students, these periods, unpaid and not still ahead (owner, 2026-12-27). */
const selectable = computed(() =>
  rows.value.flatMap((s) =>
    s.periods
      .filter((p) => !p.paid && (picksDate.value || !isFuture(p, today.value)) && billing.value && shownColumns.value.includes(columnKey(billing.value, p)))
      .map((p) => ({ s, key: periodKey(p) })),
  ),
)
const pickedCount = computed(() => selectable.value.filter((x) => drafts.value[x.s.studentId]?.periods.includes(x.key)).length)
const allPicked = computed(() => selectable.value.length > 0 && pickedCount.value === selectable.value.length)
function selectAll(on: boolean): void {
  for (const x of [...selectable.value]) toggle(x.s, x.key, on)
}

// ---- the one Kaydet ----

const saving = ref(false)

function check(): boolean {
  let ok = true
  for (const s of students.value) {
    const d = drafts.value[s.studentId]
    if (!d) continue
    const a = decideAmount(true, d.amount, s.amount)
    const day = checkPaidOn(d.paidOn, today.value)
    const next = {
      amountError: a.error ? amountText(a.error) : '',
      noteError: noteTooLong(d.note) ? t.dues.fields.noteTooLong(NOTE_MAX) : '',
      paidOnError: day ? paidOnText(day) : '',
      error: d.periods.length > MAX_PERIODS ? t.dues.entry.tooMany : '',
    }
    edit(s.studentId, next)
    if (next.amountError || next.noteError || next.paidOnError || next.error) ok = false
  }
  return ok
}
/** Not about this student: the next ones would fail the same way. */
const stops = (e: unknown): boolean => !(e instanceof ApiError) || e.status === 401 || e.status === 403 || e.status === 429 || e.status >= 500

async function save(): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  if (!id || !cid || saving.value || !canWrite.value || sum.value.students === 0) return
  clear()
  if (!check()) {
    show('error', t.dues.entry.fixFirst)
    return
  }
  saving.value = true
  let savedStudents = 0
  let savedPeriods = 0
  let failed = 0
  let stop = ''
  for (const s of students.value.filter((x) => drafts.value[x.studentId])) {
    const d = drafts.value[s.studentId]!
    const { amount, different } = decideAmount(true, d.amount, s.amount)
    const rest = { ...(different ? { amount } : {}), paidOn: d.paidOn, note: noteToSend(d.note) }
    const end = term.value?.end
    try {
      if (billing.value === 'ONE_TIME') await duesApi.record(id, cid, { studentId: s.studentId, ...rest })
      else await duesApi.multiPeriod(id, cid, { studentId: s.studentId, periods: d.periods, ...(end ? { periodEnds: d.periods.map(() => end) } : {}), ...rest })
      savedStudents += 1
      savedPeriods += d.periods.length
      const { [s.studentId]: _done, ...others } = drafts.value
      drafts.value = others
    } catch (e) {
      if (stops(e)) {
        stop = duesErrorMessage(e)
        break
      }
      failed += 1
      edit(s.studentId, { error: duesErrorMessage(e) })
    }
  }
  saving.value = false
  const done = savedStudents ? t.dues.entry.saved(savedStudents, savedPeriods) : ''
  const problem = stop || (failed ? t.dues.entry.someFailed(failed) : '')
  show(problem ? 'error' : 'success', [done, problem].filter(Boolean).join(' '))
  await load(true)
  await focusTitle()
}

// ---- Excel ----

const exportOpen = ref(false)
const { nothing, check: checkPayments } = useNothingToExport(() => [pid.value, courseId.value], () => duesApi.anyRecord(pid.value!, courseId.value!))
/** The list is read again after every save. */
watch(data, () => void checkPayments())
const runExport = (from: string, to: string | undefined) => duesApi.exportCourse(pid.value!, courseId.value!, { from, to })
function onExportNotice(kind: 'success' | 'error', text: string): void {
  show(kind, text)
  void focusTitle()
}
</script>

<template>
  <div v-if="course && pid" class="dues">
    <div class="head">
      <h2>{{ t.dues.title }}</h2>
      <button type="button" class="btn excel" :disabled="nothing" :aria-expanded="exportOpen" aria-controls="dues-export-box" data-test="export-toggle" @click="exportOpen = !exportOpen">
        <AppIcon name="download" />{{ t.dues.export.open }}
      </button>
    </div>
    <div id="dues-export-box">
      <ExportForm v-if="exportOpen && !nothing" :texts="t.dues.export" :run="runExport" @notice="onExportNotice" />
    </div>

    <NoticeBar :notice="notice" />
    <DuesPlanNotice v-if="showPlanNotice" />

    <section v-if="readOnlyFree" class="alert info free" aria-labelledby="dues-free" data-test="free">
      <h3 id="dues-free">{{ t.dues.free.title }}</h3>
      <p>{{ t.dues.free.text }}</p>
      <p>{{ t.dues.free.oldRecords }}</p>
      <RouterLink :to="`/panel/courses/${encodeURIComponent(course.id)}/schedule`" class="btn secondary">{{ t.dues.free.link }}</RouterLink>
    </section>

    <!-- another month or day keeps the tools on screen (and the funnel of a phone open): only the table waits -->
    <SkeletonRows v-if="state === 'loading' && !data" :rows="5" />
    <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load()" />

    <template v-else-if="data && readOnlyFree">
      <p v-if="oldRecords.length === 0" class="surface muted" data-test="free-none">{{ t.dues.free.noRecords }}</p>
      <div v-else class="surface">
        <ul class="rows" :aria-label="t.dues.recordedLabel">
          <li v-for="r in oldRecords" :key="r.id" :class="{ cancelled: r.status === 'CANCELLED' }" :data-test="`record-${r.id}`">
            <div class="line">
              <RouterLink :to="`${base}/${encodeURIComponent(r.id)}`" class="name" :aria-label="t.dues.row.open(fullName(r))">{{ fullName(r) }}</RouterLink>
              <StatusText :kind="r.status === 'CANCELLED' ? 'cancelled' : 'paid'" />
              <span class="amount">{{ formatLira(r.amount) }}</span>
              <span v-if="r.differentAmountEntered" class="diff" :title="t.dues.row.differentAmountTitle(formatLira(r.prefillAmount))" data-test="different">{{ t.dues.row.differentAmount }}</span>
            </div>
            <p class="muted meta">
              <span>{{ t.dues.row.paidOn(formatDay(r.paidOn)) }}</span>
              <span v-if="oldPeriod(r)">{{ t.dues.row.periodLabel(oldPeriod(r)) }}</span>
            </p>
            <p v-if="r.note" class="muted note">{{ t.dues.row.note(r.note) }}</p>
          </li>
        </ul>
      </div>
    </template>

    <template v-else-if="data && billing">
      <DuesReminderSection v-if="showReminder && courseId" :provider-id="pid" :course-id="courseId" :reminder="data.reminder" :can-write="canWrite" @changed="onReminder" @notice="show" />
      <DuesWindowSection v-if="showWindow && courseId" :provider-id="pid" :course-id="courseId" :value="data.paymentWindow" :can-write="canWrite" @changed="onWindow" @notice="show" />

      <template v-if="students.length === 0">
        <!-- without a student there is nothing to pay for, so no day either; a chosen one can be changed back (owner 2026-12-27) -->
        <ListTools v-if="picksDate && route.query.period" id="dues-entry" :fields="termFields">
          <template v-if="picksLesson" #after><DuesLessonDate :day="chosen ?? today" :today="today" @change="(v) => goPeriod(v, null)" /></template>
        </ListTools>
        <SkeletonRows v-if="state === 'loading'" :rows="3" />
        <EmptyState v-else :level="3" :title="t.dues.entry.emptyTitle" :text="t.dues.entry.emptyText">
          <RouterLink :to="`/panel/courses/${encodeURIComponent(course.id)}/members`" class="btn secondary">{{ t.dues.membersLink }}</RouterLink>
        </EmptyState>
      </template>
      <section v-else class="surface entry" aria-labelledby="dues-entry" data-test="entry">
        <h3 id="dues-entry" class="visually-hidden">{{ t.dues.title }}</h3>
        <div v-if="canWrite" class="top">
          <p class="intro">{{ t.dues.entry.intro }}</p>
          <label class="all">
            <input type="checkbox" :checked="allPicked" :indeterminate="pickedCount > 0 && !allPicked" :disabled="selectable.length === 0 || state === 'loading'" data-test="select-all" @change="selectAll(($event.target as HTMLInputElement).checked)" />
            {{ totalPages > 1 ? t.dues.entry.selectPage : t.dues.entry.selectAll }}
          </label>
        </div>
        <ListTools
          id="dues-entry"
          class="flat"
          :fields="showFields"
          :search="{ value: search, label: t.dues.entry.searchLabel, placeholder: t.dues.entry.searchPlaceholder, button: t.dues.entry.search }"
          @search="(v) => (search = v)"
          @clear="clearFilters"
        >
          <template v-if="picksLesson" #after><DuesLessonDate :day="chosen ?? today" :today="today" @change="(v) => goPeriod(v, null)" /></template>
          <template #sort><SortSelect id="dues-entry-sort" :label="t.students.list.sortLabel" :value="sort" :options="sortOptions" data-test="sort" @change="(v) => (sort = v)" /></template>
        </ListTools>
        <SkeletonRows v-if="state === 'loading'" :rows="5" />
        <p v-else-if="rows.length === 0" class="muted" data-test="empty">{{ t.dues.entry.emptyFilter }}</p>
        <template v-else>
        <div v-if="groups.length > 1" class="months" role="group" :aria-label="t.dues.entry.columns">
          <button type="button" class="btn quiet" :aria-label="t.dues.entry.earlier" :disabled="group === 0" data-test="earlier" @click="moved = group - 1"><AppIcon name="chevron-left" /><span class="word">{{ t.dues.entry.earlier }}</span></button>
          <span class="range" role="status" data-test="range">{{ rangeText }}</span>
          <button type="button" class="btn quiet" :aria-label="t.dues.entry.later" :disabled="group === groups.length - 1" data-test="later" @click="moved = group + 1"><span class="word">{{ t.dues.entry.later }}</span><AppIcon name="chevron-right" /></button>
        </div>
        <div class="table-frame">
        <table v-stack class="rows entry-table" data-test="entry-table">
          <caption class="visually-hidden">{{ t.dues.title }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ t.dues.entry.student }}</th>
              <th v-for="c in shownColumns" :key="c" scope="col">{{ columnName(c) }}</th>
            </tr>
          </thead>
          <DuesStudentRow
            v-for="s in rows"
            :key="s.studentId"
            :student="s"
            :billing="billing"
            :today="today"
            :columns="shownColumns"
            :base="base"
            :draft="drafts[s.studentId]"
            :can-write="canWrite"
            :highlighted="s.studentId === wanted"
            @toggle="(key, on) => toggle(s, key, on)"
            @amount="(v) => edit(s.studentId, { amount: v, amountError: '' })"
            @paid-on="(v) => edit(s.studentId, { paidOn: v, paidOnError: '' })"
            @note="(v) => edit(s.studentId, { note: v, noteError: '' })"
          />
        </table>
        </div>
        </template>
        <div v-if="state === 'ready'" class="foot">
          <div class="sums">
            <p role="status" data-test="status">{{ status }}</p>
            <p v-if="earlierUnpaid" data-test="earlier-unpaid">{{ t.dues.entry.earlierUnpaid(earlierUnpaid) }}</p>
          </div>
          <PagerNav v-if="rows.length" :total-pages="totalPages" :page="page" @update:page="page = $event" />
        </div>

        <form v-if="canWrite && sum.students" class="save-bar" novalidate data-test="save-bar" @submit.prevent="save">
          <p class="count" role="status" data-test="selected">{{ t.dues.entry.selected(sum.students, sum.periods, formatLira(sum.total)) }}</p>
          <button type="button" class="btn quiet" :disabled="saving" data-test="drop" @click="dropAll">{{ t.dues.entry.cancel }}</button>
          <button type="submit" class="btn" :disabled="saving" data-test="save"><AppIcon name="check" />{{ saving ? t.dues.entry.saving : t.dues.entry.save }}</button>
        </form>
      </section>
    </template>
  </div>
</template>

<style scoped>
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s3) var(--s4); margin-bottom: var(--gap-block); }
.head h2 { margin: 0; font-size: var(--fs-item); }
.free { margin-bottom: var(--gap-block); }
.free h3 { margin: 0 0 var(--s1); font-size: var(--fs-item); }
.free p { margin: 0 0 var(--s2); }
.entry { display: grid; gap: var(--s3); }
.intro, .count { margin: 0; }
/* Under the table, like the Aidat page: the numbers as plain text at the left, the pages in the middle */
.foot { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: var(--s2) var(--s4); }
.foot :deep(.pager) { padding: 0; }
.sums { color: var(--muted); font-size: var(--fs-small); }
.sums p { margin: 0; }
.flat { margin: 0; }
.top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 var(--s4); }
.all { display: inline-flex; align-items: center; gap: var(--s2); min-height: var(--target); font-weight: var(--fw-label); cursor: pointer; }
.all input { flex: none; width: var(--size-check); height: var(--size-check); margin: 0; }
/* the arrows sit right beside the periods they move */
.months { display: flex; align-items: center; justify-content: center; gap: var(--s3); }
.months .btn { padding-inline: var(--s2); }
.range { font-weight: var(--fw-strong); text-align: center; }
.entry .table-frame { padding: 0; }
/* the frame scrolls sideways and would cut off the open calendar of a row */
.entry .table-frame:has([aria-haspopup='dialog'][aria-expanded='true']) { overflow: visible; }
@media not all and (max-width: 599px) { .entry-table :deep(:is(th, td)) { padding-inline: var(--s2); } }
.rows { margin: 0; }
.rows li.cancelled .name, .rows li.cancelled .amount { color: var(--muted); }
.line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s1) var(--s4); }
.name { font-size: var(--fs-item); font-weight: var(--fw-label); overflow-wrap: anywhere; min-width: 0; }
.amount { font-weight: var(--fw-label); margin-inline-start: auto; }
.diff { padding: 0 var(--s2); color: var(--d3-on-type); background: var(--d3-type-music); border-radius: var(--radius-pill); font-size: var(--fs-small); font-weight: var(--fw-label); }
.meta, .note { display: flex; flex-wrap: wrap; gap: 0 var(--s4); margin: var(--s1) 0 0; }
/* The one Kaydet stays in view while there is something to save */
.save-bar {
  position: sticky; bottom: 0; z-index: 4; display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s4);
  padding: var(--s3) var(--s4); background: var(--raised); border-radius: var(--card-radius); box-shadow: var(--shadow-pop);
}
.count { flex: 1 1 var(--w-col-s); font-weight: var(--fw-label); }
@media (max-width: 599px) {
  .foot { grid-template-columns: minmax(0, 1fr); }
  .foot :deep(.pager) { justify-self: center; }
  .months .word { display: none; } /* the arrows alone, on one line with the periods */
}
</style>
