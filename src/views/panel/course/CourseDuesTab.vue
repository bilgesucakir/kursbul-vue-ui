<script setup lang="ts">
/**
 * Aidat tab of one course (docs/tabs/panel-dues.md, API doc 33): the period (it follows the billing period of the course and lives
 * in the address as ?period=), the records of that period, the students with no record, "Ödendi" for one student, several
 * periods for one student, the bulk "Seçilenleri ödendi olarak kaydet" and Excel'e aktar. Kursbul only records: nothing is charged,
 * nothing is a debt. Reads and the Excel file work on every plan; every write needs the plan feature DUES.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { duesApi } from '@/api/dues'
import type { BillingPeriod, DuesBulkResult, DuesCourseView, DuesNotRecorded, DuesReminder } from '@/api/types'
import DuesMultiForm from '@/components/panel/dues/DuesMultiForm.vue'
import DuesPeriodPicker from '@/components/panel/dues/DuesPeriodPicker.vue'
import DuesReminderSection from '@/components/panel/dues/DuesReminder.vue'
import DuesPlanNotice from '@/components/panel/dues/DuesPlanNotice.vue'
import DuesQuickForm from '@/components/panel/dues/DuesQuickForm.vue'
import ExportForm from '@/components/panel/ExportForm.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import DateField from '@/components/ui/DateField.vue'
import FormField from '@/components/ui/FormField.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import StatusText from '@/components/ui/StatusText.vue'
import { useNotice } from '@/composables/useNotice'
import { formatDay, formatLira } from '@/format'
import { errorMessage, t } from '@/i18n'
import { turkishNow } from '@/panel/attendanceTime'
import { useCourseEditor } from '@/panel/courseEditor'
import { currentProvider } from '@/panel/currentProvider'
import { checkPaidOn, rowPrefill, skipReason } from '@/panel/duesForm'
import { duesErrorMessage } from '@/panel/duesErrors'
import { defaultPeriod, normalizePeriod, periodWords } from '@/panel/duesPeriod'
import { canManageStudents } from '@/panel/permissions'
import { useDuesPlan } from '@/panel/studentPlan'
import type { DuesFieldValues } from '@/panel/useDuesFields'
import { useProviderId } from '@/panel/useProviderId'

const DAY = /^\d{4}-\d{2}-\d{2}$/

const { course } = useCourseEditor()
const route = useRoute()
const router = useRouter()
const pid = useProviderId()
const plan = useDuesPlan()
const { notice, show, clear, focusTitle } = useNotice()
const today = turkishNow().date

const courseId = computed(() => course.value?.id ?? null)
const base = computed(() => `/panel/courses/${encodeURIComponent(courseId.value ?? '')}/dues`)
const billing = computed(() => course.value?.billingPeriod ?? null)
/** A free course (no price) records no new aidat, but its old records stay readable: the API answers 200 with `courseFree: true`. */
const isFree = computed(() => !!course.value && (course.value.free || !course.value.billingPeriod))
const canWrite = computed(() => plan.canWrite.value)
const showPlanNotice = computed(() => plan.planBlocked.value && canManageStudents(currentProvider.role.value))

const one = (v: unknown): string => {
  const s = Array.isArray(v) ? v[0] : v
  return typeof s === 'string' && DAY.test(s) ? s : ''
}
const queryPeriod = computed(() => one(route.query.period))
/** The period on screen: the address, else what the API read (today's period). ONE_TIME has none. */
const period = computed<string | null>(() => {
  if (isFree.value) return null
  const b = billing.value
  if (!b || b === 'ONE_TIME') return null
  return normalizePeriod(b, queryPeriod.value) ?? data.value?.reference ?? defaultPeriod(b, today)
})
const label = ref('')
/** The payment reminder exists for a paid MONTHLY course only. */
const showReminder = computed(() => !isFree.value && billing.value === 'MONTHLY' && data.value?.courseFree !== true)

const data = ref<DuesCourseView | null>(null)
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
    // A free course lists all its old records (no period); a paid ONE_TIME course ignores the period too.
    const asked = isFree.value || !billing.value || billing.value === 'ONE_TIME' ? null : queryPeriod.value ? normalizePeriod(billing.value, queryPeriod.value) : null
    const res = await duesApi.course(id, cid, asked)
    if (mine !== token) return
    data.value = res
    selected.value = selected.value.filter((s) => res.notRecorded.some((r) => r.studentId === s))
    state.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}
onMounted(() => void load())
watch([() => route.fullPath, pid, courseId, isFree], () => void load())
watch(queryPeriod, () => {
  selected.value = []
  openForm.value = null
  bulkResult.value = null
})

function goPeriod(p: string): void {
  void router.push({ path: base.value, query: { period: p } })
}

function onReminder(r: DuesReminder): void {
  if (data.value) data.value = { ...data.value, reminder: r }
}

// ---- what is shown ----

const onlyMissing = ref(false)
const records = computed(() => data.value?.records ?? [])
const missing = computed(() => data.value?.notRecorded ?? [])
const showRecorded = computed(() => !onlyMissing.value && records.value.length > 0)
const empty = computed(() => records.value.length === 0 && missing.value.length === 0)
const summary = computed(() => (data.value ? t.dues.summary(data.value.recordedCount, formatLira(data.value.recordedTotal)) : ''))
/** A free course: only the old records are listed; nothing can be recorded. */
const readOnlyFree = computed(() => isFree.value || data.value?.courseFree === true)
const fullName = (r: { firstName: string; lastName: string }) => `${r.firstName} ${r.lastName}`
const prefillOf = (r: DuesNotRecorded) => rowPrefill(r, data.value?.priceAmount ?? course.value?.priceAmount ?? null)
const recordPeriod = (r: { billingPeriod: BillingPeriod; periodStart: string | null; periodLabel: string | null }) =>
  r.periodLabel || r.billingPeriod === 'YEARLY' ? periodWords(r.billingPeriod, r.periodStart, r.periodLabel) : ''

// ---- one student: "Ödendi" and "Birkaç dönem" ----

const openForm = ref<{ kind: 'quick' | 'multi'; id: string } | null>(null)
const formBusy = ref(false)
const formError = ref('')

function openQuick(r: DuesNotRecorded): void {
  formError.value = ''
  openForm.value = { kind: 'quick', id: r.studentId }
}
function openMulti(r: DuesNotRecorded): void {
  formError.value = ''
  openForm.value = { kind: 'multi', id: r.studentId }
}
function closeForm(): void {
  openForm.value = null
  formError.value = ''
}

/** The period part of a request: the student's own period start (a yearly course differs per student), else the one on screen. */
function periodBody(start: string | null): { period?: string; periodLabel?: string } {
  const p = start ?? period.value
  if (billing.value === 'ONE_TIME' || !p) return {}
  const body: { period?: string; periodLabel?: string } = { period: p }
  if (billing.value === 'PER_TERM' && label.value.trim()) body.periodLabel = label.value.trim()
  return body
}

async function afterWrite(e: unknown): Promise<void> {
  // somebody else was faster: show what is there now
  if (e instanceof ApiError && (e.code === 'DUES_ALREADY_RECORDED' || e.code === 'STALE_VERSION')) await load(true)
}

async function recordOne(r: DuesNotRecorded, v: DuesFieldValues): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  if (!id || !cid || formBusy.value || !canWrite.value) return
  clear()
  formError.value = ''
  formBusy.value = true
  try {
    await duesApi.record(id, cid, { studentId: r.studentId, ...periodBody(r.periodStart), amount: v.amount, paidOn: v.paidOn, note: v.note })
    closeForm()
    show('success', t.dues.quick.recorded(fullName(r)))
    await load(true)
    await focusTitle()
  } catch (e) {
    formError.value = duesErrorMessage(e)
    await afterWrite(e)
  } finally {
    formBusy.value = false
  }
}

async function recordMulti(r: DuesNotRecorded, v: DuesFieldValues & { periods: string[]; periodLabels?: string[] }): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  if (!id || !cid || formBusy.value || !canWrite.value) return
  clear()
  formError.value = ''
  formBusy.value = true
  try {
    const made = await duesApi.multiPeriod(id, cid, { studentId: r.studentId, periods: v.periods, ...(v.periodLabels ? { periodLabels: v.periodLabels } : {}), amount: v.amount, paidOn: v.paidOn, note: v.note })
    closeForm()
    show('success', t.dues.multi.recorded(fullName(r), made.length))
    await load(true)
    await focusTitle()
  } catch (e) {
    formError.value = duesErrorMessage(e)
    await afterWrite(e)
  } finally {
    formBusy.value = false
  }
}

// ---- many students: the checkboxes and "Seçilenleri ödendi olarak kaydet" ----

const selected = ref<string[]>([])
const bulkPaidOn = ref(today)
const bulkError = ref('')
const bulkBusy = ref(false)
const bulkResult = ref<{ added: number; skipped: DuesBulkResult['skipped'] } | null>(null)

const isSelected = (r: DuesNotRecorded) => selected.value.includes(r.studentId)
function toggle(r: DuesNotRecorded, on: boolean): void {
  selected.value = on ? [...new Set([...selected.value, r.studentId])] : selected.value.filter((s) => s !== r.studentId)
}
const selectAll = () => (selected.value = missing.value.map((r) => r.studentId))
const selectNone = () => (selected.value = [])

async function recordSelected(): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  if (!id || !cid || bulkBusy.value || !canWrite.value || selected.value.length === 0) return
  clear()
  bulkError.value = ''
  const problem = checkPaidOn(bulkPaidOn.value, today)
  if (problem) {
    bulkError.value =
      problem === 'required'
        ? t.dues.fields.paidOnRequired
        : problem === 'invalid'
          ? t.dues.fields.paidOnInvalid
          : problem === 'future'
            ? t.dues.fields.paidOnFuture
            : t.dues.fields.paidOnPast
    return
  }
  // A yearly course has a window per student, so students are sent in groups with the same period start.
  const groups = new Map<string, string[]>()
  for (const r of missing.value.filter(isSelected)) {
    const key = r.periodStart ?? ''
    groups.set(key, [...(groups.get(key) ?? []), r.studentId])
  }
  bulkBusy.value = true
  let added = 0
  const skipped: DuesBulkResult['skipped'] = []
  try {
    for (const [start, ids] of groups) {
      const res = await duesApi.bulk(id, cid, { studentIds: ids, ...periodBody(start || null), paidOn: bulkPaidOn.value })
      added += res.records.length
      skipped.push(...res.skipped)
    }
    bulkResult.value = skipped.length ? { added, skipped } : null
    show(added > 0 ? 'success' : 'info', added > 0 ? t.dues.bulk.done(added) : t.dues.bulk.doneNone)
    selected.value = []
  } catch (e) {
    bulkResult.value = skipped.length ? { added, skipped } : null
    show('error', added > 0 ? `${t.dues.bulk.done(added)} ${duesErrorMessage(e)}` : duesErrorMessage(e))
  } finally {
    bulkBusy.value = false
  }
  await load(true)
  await focusTitle()
}

const skipText = (reason: string) => t.dues.bulk.reasons[skipReason(reason)]

// ---- Excel ----

const exportOpen = ref(false)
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
    </div>

    <NoticeBar :notice="notice" />
    <DuesPlanNotice v-if="showPlanNotice" />

    <section v-if="readOnlyFree" class="alert info free" aria-labelledby="dues-free" data-test="free">
      <h3 id="dues-free">{{ t.dues.free.title }}</h3>
      <p>{{ t.dues.free.text }}</p>
      <p>{{ t.dues.free.oldRecords }}</p>
      <RouterLink :to="`/panel/courses/${encodeURIComponent(course.id)}/schedule`" class="btn secondary small">{{ t.dues.free.link }}</RouterLink>
    </section>

    <DuesReminderSection
      v-if="showReminder && state === 'ready' && pid && courseId"
      :provider-id="pid"
      :course-id="courseId"
      :reminder="data?.reminder ?? null"
      :can-write="canWrite"
      @changed="onReminder"
      @notice="show"
    />

    <div v-if="billing || readOnlyFree" class="surface dues-card" data-test="dues-card">
      <DuesPeriodPicker v-if="billing && !readOnlyFree" :billing="billing" :period="period" :label="label" :today="today" @update:period="goPeriod" @update:label="label = $event" />

      <SkeletonRows v-if="state === 'loading'" :rows="4" />
      <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load()" />
      <template v-else-if="data">
        <p class="summary" role="status" data-test="summary">{{ summary }}</p>

        <div v-if="missing.length" class="chips filter">
          <label class="chip"><input v-model="onlyMissing" type="checkbox" data-test="only-missing" /><span>{{ t.dues.filterMissing }}</span></label>
        </div>

        <section v-if="bulkResult" class="alert warning skipped" aria-labelledby="dues-skipped" data-test="skipped">
          <h3 id="dues-skipped">{{ t.dues.bulk.skippedTitle }}</h3>
          <p>{{ t.dues.bulk.skippedIntro }}</p>
          <ul>
            <li v-for="s in bulkResult.skipped" :key="s.studentId">{{ fullName(s) }}: {{ skipText(s.reason) }}</li>
          </ul>
          <button type="button" class="btn quiet small" @click="bulkResult = null">{{ t.dues.bulk.dismiss }}</button>
        </section>

        <p v-if="empty && readOnlyFree" class="muted" data-test="free-none">{{ t.dues.free.noRecords }}</p>
        <EmptyState v-else-if="empty" :level="3" :title="t.dues.emptyTitle" :text="t.dues.emptyText">
          <RouterLink :to="`/panel/courses/${encodeURIComponent(course.id)}/members`" class="btn secondary">{{ t.dues.membersLink }}</RouterLink>
        </EmptyState>

        <section v-if="showRecorded" aria-labelledby="dues-recorded" class="block">
          <h3 id="dues-recorded">{{ t.dues.recordedTitle }}</h3>
          <div class="surface">
            <ul class="rows" :aria-label="t.dues.recordedLabel">
              <li v-for="r in records" :key="r.id" :class="{ cancelled: r.status === 'CANCELLED' }" :data-test="`record-${r.id}`">
                <div class="line">
                  <RouterLink :to="`${base}/${encodeURIComponent(r.id)}`" class="name" :aria-label="t.dues.row.open(fullName(r))">{{ fullName(r) }}</RouterLink>
                  <StatusText :kind="r.status === 'CANCELLED' ? 'cancelled' : 'paid'" />
                  <span class="amount">{{ formatLira(r.amount) }}</span>
                  <span v-if="r.differentAmountEntered" class="diff" :title="t.dues.row.differentAmountTitle(formatLira(r.prefillAmount))" data-test="different">{{ t.dues.row.differentAmount }}</span>
                </div>
                <p class="muted meta">
                  <span>{{ t.dues.row.paidOn(formatDay(r.paidOn)) }}</span>
                  <span v-if="recordPeriod(r)">{{ t.dues.row.periodLabel(recordPeriod(r)) }}</span>
                </p>
                <p v-if="r.note" class="muted note">{{ t.dues.row.note(r.note) }}</p>
              </li>
            </ul>
          </div>
        </section>

        <section v-if="missing.length" aria-labelledby="dues-missing" class="block">
          <div class="subhead">
            <h3 id="dues-missing">{{ t.dues.missingTitle }}</h3>
            <div v-if="canWrite" class="btn-row">
              <button type="button" class="btn quiet small" data-test="select-all" @click="selectAll">{{ t.dues.bulk.selectAll }}</button>
              <button v-if="selected.length" type="button" class="btn quiet small" data-test="select-none" @click="selectNone">{{ t.dues.bulk.selectNone }}</button>
            </div>
          </div>
          <div class="surface">
            <ul class="rows" :aria-label="t.dues.missingLabel">
              <li v-for="r in missing" :key="r.studentId" :data-test="`missing-${r.studentId}`">
                <div class="line">
                  <label v-if="canWrite" class="tick">
                    <input type="checkbox" :checked="isSelected(r)" :aria-label="t.dues.bulk.select(fullName(r))" data-test="pick" @change="toggle(r, ($event.target as HTMLInputElement).checked)" />
                    <span class="name">{{ fullName(r) }}</span>
                  </label>
                  <span v-else class="name">{{ fullName(r) }}</span>
                  <StatusText v-if="r.passive" kind="passive" />
                  <StatusText kind="notRecorded" />
                </div>
                <p class="muted meta">
                  <span v-if="prefillOf(r) !== null">{{ t.dues.row.price(formatLira(prefillOf(r)!)) }}<template v-if="r.personalAmount !== null"> ({{ t.dues.row.personalPrice }})</template></span>
                  <span v-else>{{ t.dues.row.noPrice }}</span>
                  <span v-if="billing === 'YEARLY' && r.periodStart">{{ t.dues.row.periodLabel(periodWords('YEARLY', r.periodStart)) }}</span>
                </p>
                <div v-if="canWrite && openForm?.id !== r.studentId" class="btn-row actions">
                  <button type="button" class="btn secondary small" :aria-label="t.dues.actions.markPaidFor(fullName(r))" data-test="mark-paid" @click="openQuick(r)">{{ t.dues.actions.markPaid }}</button>
                  <button v-if="billing !== 'ONE_TIME'" type="button" class="btn quiet small" :aria-label="t.dues.actions.severalFor(fullName(r))" data-test="several" @click="openMulti(r)">{{ t.dues.actions.several }}</button>
                </div>
                <DuesQuickForm
                  v-if="openForm?.kind === 'quick' && openForm.id === r.studentId"
                  :student-name="fullName(r)"
                  :prefill="prefillOf(r)"
                  :busy="formBusy"
                  :error="formError"
                  @save="(v) => recordOne(r, v)"
                  @cancel="closeForm"
                />
                <DuesMultiForm
                  v-if="openForm?.kind === 'multi' && openForm.id === r.studentId && billing"
                  :billing="billing"
                  :student-name="fullName(r)"
                  :prefill="prefillOf(r)"
                  :first-period="r.periodStart ?? period ?? today"
                  :today="today"
                  :busy="formBusy"
                  :error="formError"
                  @save="(v) => recordMulti(r, v)"
                  @cancel="closeForm"
                />
              </li>
            </ul>
          </div>
        </section>

        <p v-if="onlyMissing && missing.length === 0" class="muted">{{ t.dues.emptyMissing }}</p>

        <div v-if="canWrite && selected.length" class="bulk-bar" role="region" :aria-label="t.dues.bulk.record" data-test="bulk-bar">
          <p class="count" role="status" data-test="bulk-count">{{ t.dues.bulk.selected(selected.length) }}</p>
          <FormField :label="t.dues.bulk.paidOn" :error="bulkError" width="date" v-slot="f">
            <DateField v-model="bulkPaidOn" :id="f.id" :max="today" :invalid="!!f.invalid" :describedby="f.describedby" data-test="bulk-paid-on" />
          </FormField>
          <button type="button" class="btn" :disabled="bulkBusy" data-test="bulk-save" @click="recordSelected">{{ bulkBusy ? t.dues.bulk.recording : t.dues.bulk.record }}</button>
        </div>
      </template>
    </div>

    <div class="excel-row">
      <button type="button" class="btn excel" :aria-expanded="exportOpen" aria-controls="dues-export-box" data-test="export-toggle" @click="exportOpen = !exportOpen">
        <AppIcon name="download" />{{ t.dues.export.open }}
      </button>
    </div>
    <div id="dues-export-box">
      <ExportForm v-if="exportOpen" :texts="t.dues.export" :run="runExport" @notice="onExportNotice" />
    </div>
  </div>
</template>

<style scoped>
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s3) var(--s4); margin-bottom: var(--s4); }
.head h2 { margin: 0; }
.free { margin-bottom: var(--s4); }
/* The period picker, the summary and the lists sit in one card; boxes inside it lose their own background so the card reads as one */
.dues-card { margin-bottom: var(--s4); }
.dues-card :deep(.surface) { background: none; padding: 0; }
.dues-card .block { margin-bottom: var(--s4); }
.free h3 { margin: 0 0 var(--s1); font-size: var(--fs-item); }
.free p { margin: 0 0 var(--s2); }
.summary { margin: 0 0 var(--s3); font-size: var(--fs-item); font-weight: var(--fw-label); }
.filter { margin-bottom: var(--s4); }
.filter .chip { position: relative; }
.block { margin-bottom: var(--s4); }
.block h3 { font-size: var(--fs-section); margin-bottom: var(--s3); }
.subhead { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2) var(--s4); margin-bottom: var(--s2); }
.subhead h3 { margin: 0; }
.rows { list-style: none; margin: var(--s2) 0 0; padding: 0; display: grid; gap: var(--s1); }
.rows li { padding: var(--s3) var(--s4); border-radius: var(--radius); }
.rows li + li { border-top: 1px solid var(--line); }
.rows li:hover { background: var(--sunk); }
.excel-row { margin: var(--s4) 0; }
.rows li.cancelled .name, .rows li.cancelled .amount { color: var(--muted); }
.line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s1) var(--s4); }
.name { font-size: var(--fs-item); font-weight: var(--fw-label); overflow-wrap: anywhere; min-width: 0; }
.tick { display: flex; align-items: center; gap: var(--s3); min-height: var(--target); cursor: pointer; }
.tick input { flex: none; width: var(--icon); height: var(--icon); margin: 0; }
.amount { font-weight: var(--fw-label); margin-inline-start: auto; }
.diff { padding: 0 var(--s2); color: var(--warning); background: var(--warning-soft); border-radius: var(--radius-pill); font-size: var(--fs-small); font-weight: var(--fw-label); }
.meta, .note { display: flex; flex-wrap: wrap; gap: 0 var(--s4); margin: var(--s1) 0 0; }
.actions { margin-top: var(--s2); }
.skipped h3 { margin: 0 0 var(--s1); font-size: var(--fs-item); }
.skipped p { margin: 0 0 var(--s2); }
.skipped ul { margin: 0 0 var(--s2); padding-inline-start: var(--s5); }
.bulk-bar {
  position: sticky;
  bottom: 0;
  z-index: 4;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--s2) var(--s4);
  margin-top: var(--s4);
  padding: var(--s3) var(--s4);
  background: var(--raised);
  border-radius: var(--radius-card);
}
.bulk-bar .count { flex: 1 1 100%; margin: 0; font-weight: var(--fw-label); }
.bulk-bar :deep(.form-field) { margin-bottom: 0; }
.bulk-bar .btn { margin-bottom: 0; }
</style>
