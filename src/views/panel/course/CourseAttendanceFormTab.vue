<script setup lang="ts">
/**
 * Take a yoklama (`/attendance/new`) or open and correct one (`/attendance/:sessionId`), docs/tabs/panel-attendance.md, API doc 32.
 * One screen for both: a date and a time on the Turkish clock, the ticked list of students, a live count, Kaydet. A new yoklama
 * reloads the roster when the date or time changes; an open one keeps its own entries and is saved with its `version`.
 * Reads work on every plan; Kaydet and Sil need the plan feature ATTENDANCE.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { attendanceApi } from '@/api/attendance'
import { ApiError } from '@/api/client'
import type { AttendanceSession } from '@/api/types'
import AttendancePlanNotice from '@/components/panel/attendance/AttendancePlanNotice.vue'
import AttendanceRoster from '@/components/panel/attendance/AttendanceRoster.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { flashText, setFlash, takeFlash } from '@/auth/flash'
import { useNotice } from '@/composables/useNotice'
import { formatDay } from '@/format'
import { errorMessage, lang, t } from '@/i18n'
import {
  countRows,
  hasErrors,
  isTimeErrorCode,
  mergeRoster,
  rowsFromEntries,
  rowsFromRoster,
  setAll,
  toEntries,
  validateAttendance,
} from '@/panel/attendanceForm'
import type { AttendanceErrors, AttendanceRow } from '@/panel/attendanceForm'
import { checkHeldAt, latestDate, lessonSuggestions, shortTime, toHeldAt, turkishNow } from '@/panel/attendanceTime'
import type { LessonSuggestion } from '@/panel/attendanceTime'
import { useCourseEditor } from '@/panel/courseEditor'
import { currentProvider } from '@/panel/currentProvider'
import { canManageAttendance } from '@/panel/permissions'
import { useAttendancePlan } from '@/panel/studentPlan'
import { useProviderId } from '@/panel/useProviderId'

const route = useRoute()
const router = useRouter()
const { course } = useCourseEditor()
const pid = useProviderId()
const plan = useAttendancePlan()
const { notice, show, clear, focusTitle, focusFirstError } = useNotice()

const sessionId = computed(() => (typeof route.params.sessionId === 'string' ? route.params.sessionId : null))
const isNew = computed(() => sessionId.value === null)
const courseId = computed(() => course.value?.id ?? null)
const courseBase = computed(() => `/panel/courses/${encodeURIComponent(courseId.value ?? '')}`)
const base = computed(() => `${courseBase.value}/attendance`)

const state = ref<'loading' | 'ready' | 'error' | 'missing'>('loading')
const loadError = ref<string | null>(null)
const session = ref<AttendanceSession | null>(null)
const date = ref('')
const time = ref('')
const rows = ref<AttendanceRow[]>([])
const errors = ref<AttendanceErrors>({})
/** The yoklama that already holds the chosen time (409 ATTENDANCE_ALREADY_EXISTS), when it can be found in the list. */
const existingId = ref<string | null>(null)
const rosterBusy = ref(false)
const rosterError = ref<string | null>(null)
const busy = ref<null | 'save' | 'delete'>(null)
const deleteOpen = ref(false)

const canWrite = computed(() => plan.canWrite.value)
const showPlanNotice = computed(() => plan.planBlocked.value && canManageAttendance(currentProvider.role.value))
const counts = computed(() => countRows(rows.value))
const latest = computed(() => latestDate())
/** The time field shows seconds only when the yoklama has some (the API keeps them). */
const timeStep = computed(() => (time.value.length > 5 ? 1 : undefined))
const suggestions = computed<LessonSuggestion[]>(() => (canWrite.value && course.value ? lessonSuggestions(course.value.scheduleSlots ?? []) : []))
const canSave = computed(() => canWrite.value && busy.value === null && !rosterBusy.value && (!isNew.value || rows.value.length > 0))

function dayName(d: string): string {
  const [y, m, day] = d.split('-').map(Number)
  return new Intl.DateTimeFormat(lang.value === 'en' ? 'en-GB' : 'tr-TR', { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(y!, m! - 1, day)))
}
function suggestionLabel(s: LessonSuggestion): string {
  return s.date === turkishNow().date ? t.attendance.form.suggestionToday(s.time) : t.attendance.form.suggestionPast(dayName(s.date), s.time)
}

// ---- loading ----

let rosterToken = 0

function fill(s: AttendanceSession): void {
  session.value = s
  date.value = s.heldDate
  time.value = shortTime(s.heldTime)
  rows.value = rowsFromEntries(s.entries)
  errors.value = {}
  existingId.value = null
}

async function loadSession(quiet = false): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  const sid = sessionId.value
  if (!id || !cid || !sid) return
  if (!quiet) state.value = 'loading'
  try {
    fill(await attendanceApi.get(id, cid, sid))
    state.value = 'ready'
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) state.value = 'missing'
    else {
      loadError.value = errorMessage(e)
      state.value = 'error'
    }
  }
}

/** The students enrolled on the chosen day. The first time they replace the list; later the ticks and notes of those still on it stay. */
async function loadRoster(first = false): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  const heldAt = toHeldAt(date.value, time.value)
  if (!id || !cid || !heldAt || checkHeldAt(date.value, time.value)) return
  const mine = ++rosterToken
  rosterBusy.value = true
  rosterError.value = null
  try {
    const res = await attendanceApi.roster(id, cid, heldAt)
    if (mine !== rosterToken) return
    rows.value = first ? rowsFromRoster(res.students) : mergeRoster(rows.value, res.students)
    state.value = 'ready'
  } catch (e) {
    if (mine !== rosterToken) return
    if (first) {
      loadError.value = errorMessage(e)
      state.value = 'error'
    } else rosterError.value = errorMessage(e)
  } finally {
    if (mine === rosterToken) rosterBusy.value = false
  }
}

async function init(): Promise<void> {
  const id = pid.value
  if (!id || !courseId.value) return
  clear()
  const flash = takeFlash()
  if (flash) show('success', flashText(flash))
  errors.value = {}
  existingId.value = null
  rosterError.value = null
  rosterToken++
  rosterBusy.value = false
  if (isNew.value) {
    session.value = null
    rows.value = []
    const now = turkishNow()
    date.value = now.date
    time.value = now.time
    state.value = 'loading'
    await loadRoster(true)
  } else {
    await loadSession()
  }
}

onMounted(() => void init())
watch([sessionId, courseId, pid], () => void init())

// ---- the date and time ----

/** After a date or time was picked: check it, then (for a new yoklama) load the roster of that day. */
function onWhenChange(): void {
  errors.value = { ...errors.value, time: undefined }
  existingId.value = null
  const problem = checkHeldAt(date.value, time.value)
  if (problem) {
    errors.value = { ...errors.value, time: t.attendance.timeProblems[problem] }
    return
  }
  if (isNew.value) void loadRoster()
}
function pick(s: LessonSuggestion): void {
  date.value = s.date
  time.value = s.time
  onWhenChange()
}

// ---- the list ----

function toggle(studentId: string, present: boolean): void {
  rows.value = rows.value.map((r) => (r.studentId === studentId ? { ...r, present } : r))
}
function setNote(studentId: string, text: string): void {
  rows.value = rows.value.map((r) => (r.studentId === studentId ? { ...r, note: text } : r))
  if (errors.value.notes?.[studentId]) {
    const { [studentId]: _gone, ...rest } = errors.value.notes
    errors.value = { ...errors.value, notes: rest }
  }
}

// ---- save ----

/** Looks for the yoklama that already has this second, to link to it. Quiet when it cannot be found. */
async function findExisting(heldAt: string): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  if (!id || !cid) return
  try {
    const res = await attendanceApi.list(id, cid, { from: date.value, to: date.value, size: 100 })
    const at = new Date(heldAt).getTime()
    const hit = res.items.find((s) => new Date(s.heldAt).getTime() === at && s.id !== sessionId.value)
    existingId.value = hit?.id ?? null
  } catch {
    existingId.value = null
  }
}

async function save(): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  if (!id || !cid || !canSave.value) return
  clear()
  existingId.value = null
  errors.value = validateAttendance(date.value, time.value, rows.value)
  if (hasErrors(errors.value)) {
    show('error', t.validation.fixFields)
    await focusFirstError(document.getElementById('main'))
    return
  }
  const heldAt = toHeldAt(date.value, time.value)!
  busy.value = 'save'
  try {
    if (isNew.value) {
      const created = await attendanceApi.create(id, cid, { heldAt, entries: toEntries(rows.value) })
      setFlash('attendanceSaved')
      await router.push(`${base.value}/${encodeURIComponent(created.id)}`)
      return
    }
    const saved = await attendanceApi.update(id, cid, sessionId.value!, { version: session.value!.version, heldAt, entries: toEntries(rows.value) })
    fill(saved)
    show('success', t.attendance.saved)
    await focusTitle()
  } catch (e) {
    const code = e instanceof ApiError ? e.code : ''
    if (code === 'STALE_VERSION') {
      await loadSession(true)
      show('warning', t.attendance.form.stale)
      await focusTitle()
    } else if (isTimeErrorCode(code)) {
      errors.value = { time: errorMessage(e) }
      if (code === 'ATTENDANCE_ALREADY_EXISTS') await findExisting(heldAt)
      show('error', t.validation.fixFields)
      await focusFirstError(document.getElementById('main'))
    } else {
      show('error', errorMessage(e)) // STUDENT_NOT_ENROLLED, PLAN_FEATURE_NOT_INCLUDED, ...
      await focusTitle()
    }
  } finally {
    busy.value = null
  }
}

// ---- delete ----

const whenText = computed(() => (session.value ? t.attendance.form.when(formatDay(session.value.heldDate), shortTime(session.value.heldTime)) : ''))

async function confirmDelete(): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  const sid = sessionId.value
  if (!id || !cid || !sid || busy.value) return
  clear()
  busy.value = 'delete'
  try {
    await attendanceApi.remove(id, cid, sid)
    setFlash('attendanceDeleted')
    deleteOpen.value = false
    await router.push(base.value)
    return
  } catch (e) {
    show('error', errorMessage(e))
  } finally {
    busy.value = null
    deleteOpen.value = false
  }
  await focusTitle()
}

const who = (name: string | null) => name ?? t.attendance.list.deletedAccount
</script>

<template>
  <div v-if="course && pid" class="att-form">
    <p class="back"><RouterLink :to="base" data-test="back">{{ t.attendance.back }}</RouterLink></p>

    <SkeletonRows v-if="state === 'loading'" :rows="4" />
    <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="init" />
    <EmptyState v-else-if="state === 'missing'" :title="t.attendance.form.notFoundTitle" :text="t.attendance.form.notFoundText">
      <RouterLink :to="base" class="btn">{{ t.attendance.back }}</RouterLink>
    </EmptyState>

    <template v-else>
      <h2>{{ isNew ? t.attendance.form.newTitle : t.attendance.form.editTitle }}</h2>
      <p v-if="session" class="meta muted">
        <span>{{ t.attendance.list.createdBy(who(session.createdByName)) }}</span>
        <span v-if="session.updatedByName">{{ t.attendance.list.updatedBy(who(session.updatedByName)) }}</span>
      </p>

      <NoticeBar :notice="notice" />
      <AttendancePlanNotice v-if="showPlanNotice" />

      <!-- Taking a new yoklama needs the plan; the plan notice above says so and there is nothing to fill in -->
      <template v-if="!isNew || canWrite">
        <form novalidate @submit.prevent="save">
          <div class="when">
            <FormField :label="t.attendance.form.date" v-slot="f">
              <input :id="f.id" v-model="date" type="date" required :max="latest" :disabled="!canWrite" data-test="date" @change="onWhenChange" />
            </FormField>
            <div>
              <FormField :label="t.attendance.form.time" :hint="t.attendance.form.timeHint" :error="errors.time" v-slot="f">
                <input
                  :id="f.id"
                  v-model="time"
                  type="time"
                  required
                  :step="timeStep"
                  :disabled="!canWrite"
                  :aria-describedby="f.describedby"
                  :aria-invalid="f.invalid"
                  data-test="time"
                  @change="onWhenChange"
                />
              </FormField>
              <p v-if="existingId" class="existing"><RouterLink :to="`${base}/${encodeURIComponent(existingId)}`" data-test="existing">{{ t.attendance.form.existing }}</RouterLink></p>
            </div>
          </div>

          <div v-if="suggestions.length" class="suggest" role="group" :aria-label="t.attendance.form.suggestions">
            <span class="muted">{{ t.attendance.form.suggestions }}</span>
            <button
              v-for="s in suggestions"
              :key="`${s.date} ${s.time}`"
              type="button"
              class="btn secondary small"
              data-test="suggestion"
              :aria-pressed="s.date === date && s.time === time"
              @click="pick(s)"
            >
              {{ suggestionLabel(s) }}
            </button>
          </div>

          <p v-if="rosterError" class="alert error" role="alert">
            {{ rosterError }}
            <button type="button" class="btn quiet" @click="loadRoster()">{{ t.ui.retry }}</button>
          </p>
          <p v-if="rosterBusy" class="muted" role="status">{{ t.attendance.form.refreshing }}</p>

          <EmptyState v-if="rows.length === 0 && !rosterBusy" :level="3" :title="t.attendance.form.emptyTitle" :text="t.attendance.form.emptyText">
            <RouterLink :to="`${courseBase}/members`" class="btn secondary" data-test="members-link">{{ t.attendance.form.membersLink }}</RouterLink>
          </EmptyState>
          <AttendanceRoster
            v-else
            :rows="rows"
            :disabled="!canWrite"
            :errors="errors.notes"
            @toggle="toggle"
            @note="setNote"
            @all="(p) => (rows = setAll(rows, p))"
          />

          <div v-if="canWrite" class="save-bar">
            <p class="counts" role="status" :aria-label="t.attendance.form.counter" data-test="counter">
              <span>{{ t.attendance.form.present(counts.present) }}</span>
              <span>{{ t.attendance.form.absent(counts.absent) }}</span>
            </p>
            <button type="submit" class="btn" :disabled="!canSave" data-test="save">{{ busy === 'save' ? t.attendance.form.saving : t.provider.save }}</button>
          </div>
        </form>

        <div v-if="!isNew && canWrite" class="remove">
          <button type="button" class="btn danger" :disabled="busy !== null" data-test="delete" @click="deleteOpen = true">{{ t.attendance.form.deleteButton }}</button>
        </div>
      </template>

      <ConfirmDialog
        :open="deleteOpen"
        :title="t.attendance.form.deleteTitle"
        :text="t.attendance.form.deleteText(whenText)"
        :busy="busy === 'delete'"
        @confirm="confirmDelete"
        @cancel="deleteOpen = false"
      />
    </template>
  </div>
</template>

<style scoped>
.back { margin: 0 0 var(--s3); }
.att-form h2 { margin-bottom: var(--s2); }
.meta { display: flex; flex-wrap: wrap; gap: 0 var(--s4); margin: 0 0 var(--s4); }
.when { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 var(--s4); max-width: var(--w-form); }
.existing { margin: calc(-1 * var(--s2)) 0 var(--s4); }
.suggest { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2); margin: 0 0 var(--s5); }
.suggest .btn[aria-pressed='true'] { background: var(--primary-soft); }
.save-bar {
  position: sticky;
  bottom: 0;
  z-index: 4;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--s2) var(--s4);
  margin-top: var(--s5);
  padding: var(--s3) var(--s4);
  background: var(--surface);
  border-top: 1px solid var(--line);
}
.counts { display: flex; flex-wrap: wrap; gap: 0 var(--s4); margin: 0; font-weight: 600; font-size: var(--fs-item); }
.remove { margin-top: var(--s6); }
@media (max-width: 599px) {
  .when { grid-template-columns: minmax(0, 1fr); }
}
</style>
