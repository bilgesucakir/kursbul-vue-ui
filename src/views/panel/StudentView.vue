<script setup lang="ts">
/**
 * One student (docs/tabs/panel-students.md section 4, API doc 30): details with edit and version handling, status, the courses
 * with their enrolments and Kişisel ücret, delete (manual students only), the Aidat history (StudentDues), the Malzeme section (StudentEquipment)
 * and, for Yoklama, a link to the Yoklama tab of each of the student's courses (there is no per-student attendance endpoint yet). Everything is readable on every plan; writes are hidden without STUDENT_MANAGEMENT.
 */
import BackLink from '@/components/ui/BackLink.vue'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { courseApi } from '@/api/courses'
import { studentApi } from '@/api/students'
import type { CourseSummary, Student } from '@/api/types'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import StudentDues from '@/components/panel/student/StudentDues.vue'
import StudentEquipment from '@/components/panel/student/StudentEquipment.vue'
import StudentEnrolments from '@/components/panel/student/StudentEnrolments.vue'
import StudentFormFields from '@/components/panel/student/StudentFormFields.vue'
import StudentPlanNotice from '@/components/panel/student/StudentPlanNotice.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import StatusText from '@/components/ui/StatusText.vue'
import { flashText, setFlash, takeFlash } from '@/auth/flash'
import { useNotice } from '@/composables/useNotice'
import { errorMessage, t } from '@/i18n'
import { currentProvider } from '@/panel/currentProvider'
import { equipmentFlashText, takeEquipmentFlash } from '@/panel/equipmentFlash'
import { canManageStudents } from '@/panel/permissions'
import {
  canDeleteStudent,
  emptyStudentForm,
  fieldForStudentErrorCode,
  studentToForm,
  toUpdateRequest,
  validateStudent,
} from '@/panel/studentForm'
import type { StudentErrors, StudentForm } from '@/panel/studentForm'
import { useStudentPlan } from '@/panel/studentPlan'
import { useProviderId } from '@/panel/useProviderId'

const route = useRoute()
const router = useRouter()
const pid = useProviderId()
const plan = useStudentPlan()
const { notice, show, clear, focusTitle, focusFirstError } = useNotice()
const flash = takeFlash()
if (flash) show(flash === 'studentCreatedPartial' ? 'warning' : 'success', flashText(flash))
// after Geri al from this page ("Forma: 1 adet geri alındı.")
const equipmentFlash = takeEquipmentFlash()
if (equipmentFlash) show('success', equipmentFlashText(equipmentFlash))

const studentId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''))
const status = ref<'loading' | 'ready' | 'error' | 'missing'>('loading')
const loadError = ref<string | null>(null)
const student = ref<Student | null>(null)
const courses = ref<CourseSummary[]>([])
const form = reactive<StudentForm>(emptyStudentForm())
const baseline = ref('')
const errors = ref<StudentErrors>({})
const attempted = ref(false)
const busy = ref<null | 'save' | 'status' | 'delete'>(null)
/** Bumped when the form is filled from the server, so the birth date select starts again from the new value. */
const fillCount = ref(0)

const canWrite = computed(() => plan.canWrite.value)
const showPlanNotice = computed(() => plan.planBlocked.value && canManageStudents(currentProvider.role.value))
const dirty = computed(() => JSON.stringify(form) !== baseline.value)
/** The student's courses (every enrolment, open or ended, once per course): each links to that course's Yoklama tab. */
const attendanceCourses = computed(() => {
  const seen = new Map<string, string>()
  for (const e of student.value?.enrolments ?? []) if (!seen.has(e.courseId)) seen.set(e.courseId, e.courseName)
  return [...seen].map(([id, name]) => ({ id, name }))
})
const fullName = computed(() => (student.value ? `${student.value.firstName} ${student.value.lastName}` : ''))

function fill(s: Student): void {
  student.value = s
  Object.assign(form, studentToForm(s))
  baseline.value = JSON.stringify(form)
  errors.value = {}
  attempted.value = false
  fillCount.value++
}

async function load(keepNotice = false): Promise<void> {
  const id = pid.value
  if (!id || !studentId.value) return
  if (!keepNotice) status.value = 'loading'
  try {
    fill(await studentApi.get(id, studentId.value))
    status.value = 'ready'
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) status.value = 'missing'
    else {
      loadError.value = errorMessage(e)
      status.value = 'error'
    }
  }
}

/** The courses are needed for the regular price next to Kişisel ücret and for the "enrol in another course" list. */
async function loadCourses(): Promise<void> {
  const id = pid.value
  if (!id) return
  try {
    courses.value = (await courseApi.list(id, { size: 100, sort: 'NAME_ASC' })).items
  } catch {
    courses.value = [] // the prices then read "could not be read"; the page still works
  }
}

onMounted(() => {
  void load()
  void loadCourses()
})
watch([pid, studentId], () => {
  clear()
  void load()
  void loadCourses()
})
watch(
  form,
  () => {
    if (attempted.value) errors.value = validateStudent(form)
  },
  { deep: true },
)

// ---- save the details ----

async function save(): Promise<void> {
  const id = pid.value
  if (!id || !student.value || busy.value || !canWrite.value) return
  clear()
  attempted.value = true
  errors.value = validateStudent(form)
  if (Object.keys(errors.value).length) {
    show('error', t.validation.fixFields)
    await focusFirstError(document.getElementById('main'))
    return
  }
  busy.value = 'save'
  try {
    const saved = await studentApi.update(id, student.value.id, toUpdateRequest(form))
    // The enrolments are not part of the form; keep what is shown and take the new version and fields.
    fill({ ...saved, enrolments: saved.enrolments })
    show('success', t.students.page.saved)
    await focusTitle()
  } catch (e) {
    const code = e instanceof ApiError ? e.code : ''
    const field = fieldForStudentErrorCode(code, form)
    if (code === 'STALE_VERSION') {
      show('error', t.students.page.stale, true)
      await focusTitle()
    } else if (field && field !== 'courses') {
      errors.value = { [field]: errorMessage(e) }
      show('error', t.validation.fixFields)
      await focusFirstError(document.getElementById('main'))
    } else {
      show('error', errorMessage(e))
      await focusTitle()
    }
  } finally {
    busy.value = null
  }
}

async function reloadLatest(): Promise<void> {
  clear()
  await load(true)
  if (status.value === 'ready') show('info', t.students.page.reloaded)
  await focusTitle()
}

function discard(): void {
  clear()
  if (student.value) fill(student.value)
}

// ---- status ----

async function changeStatus(next: 'ACTIVE' | 'PASSIVE'): Promise<void> {
  const id = pid.value
  if (!id || !student.value || busy.value) return
  clear()
  busy.value = 'status'
  try {
    const updated = await studentApi.setStatus(id, student.value.id, next)
    if (dirty.value) student.value = updated
    else fill(updated)
    show('success', next === 'PASSIVE' ? t.students.page.madePassive : t.students.page.madeActive)
  } catch (e) {
    show('error', errorMessage(e)) // STUDENT_HAS_APPLICATION_ENROLMENTS, said in words
  } finally {
    busy.value = null
  }
  await focusTitle()
}

// ---- messages from the courses part ----

function onNotice(kind: 'success' | 'error', text: string): void {
  show(kind, text)
  void focusTitle()
}
async function onChanged(): Promise<void> {
  const id = pid.value
  if (!id || !student.value) return
  try {
    const fresh = await studentApi.get(id, student.value.id)
    // Only the enrolments (and status) change here; unsaved edits of the form stay as they are.
    if (dirty.value) student.value = fresh
    else fill(fresh)
  } catch (e) {
    show('error', errorMessage(e))
  }
}

// ---- delete (manual students only) ----

const deleteOpen = ref(false)
const deleteRule = computed(() => {
  const s = student.value?.source
  return s === 'APPLICATION' ? t.students.remove.ruleApplication : s === 'JOIN_CODE' ? t.students.remove.ruleJoinCode : t.students.remove.ruleManual
})

async function confirmDelete(): Promise<void> {
  const id = pid.value
  if (!id || !student.value) return
  busy.value = 'delete'
  clear()
  try {
    await studentApi.remove(id, student.value.id)
    setFlash('studentDeleted')
    deleteOpen.value = false
    await router.push('/panel/students')
    return
  } catch (e) {
    show('error', errorMessage(e)) // STUDENT_HAS_EQUIPMENT_OUT, STUDENT_FROM_APPLICATION
  } finally {
    busy.value = null
    deleteOpen.value = false
  }
  await focusTitle()
}
</script>

<template>
  <SkeletonRows v-if="status === 'loading'" :rows="4" />
  <ErrorState v-else-if="status === 'error'" :message="loadError" @retry="load()" />
  <EmptyState v-else-if="status === 'missing'" :level="1" :title="t.students.notFoundTitle" :text="t.students.notFoundText">
    <RouterLink to="/panel/students" class="btn">{{ t.students.backToList }}</RouterLink>
  </EmptyState>

  <template v-else-if="student">
    <BackLink to="/panel/students" :label="t.students.backToList" />
    <header class="head">
      <h1>{{ t.students.page.title }}</h1>
      <p class="name" data-test="student-name">{{ fullName || t.students.unnamed }}</p>
      <p class="line"><StatusText :kind="student.status === 'ACTIVE' ? 'active' : 'passive'" /></p>
    </header>

    <NoticeBar :notice="notice" :reload-label="t.courses.reloadLatest" @reload="reloadLatest" />
    <StudentPlanNotice v-if="showPlanNotice" />

    <dl class="facts surface">
      <dt>{{ t.students.page.source }}</dt>
      <dd>{{ t.students.list.sources[student.source] }}</dd>
      <dt>{{ t.students.page.inApp }}</dt>
      <dd>{{ student.linkedToAccount ? t.students.page.inAppYes : t.students.page.inAppNo }}</dd>
    </dl>

    <form class="student-form" novalidate @submit.prevent="save">
      <StudentFormFields :key="fillCount" :form="form" :errors="errors" :disabled="!canWrite" />
    </form>

    <section v-if="canWrite" aria-labelledby="stu-status" class="block surface">
      <h2 id="stu-status">{{ t.students.page.statusTitle }}</h2>
      <p class="hint">{{ t.students.page.passiveHint }}</p>
      <button
        v-if="student.status === 'ACTIVE'"
        type="button"
        class="btn secondary"
        :disabled="busy !== null"
        @click="changeStatus('PASSIVE')"
      >
        {{ busy === 'status' ? t.students.page.working : t.students.page.makePassive }}
      </button>
      <button v-else type="button" class="btn secondary" :disabled="busy !== null" @click="changeStatus('ACTIVE')">
        {{ busy === 'status' ? t.students.page.working : t.students.page.makeActive }}
      </button>
    </section>

    <StudentEnrolments
      :provider-id="pid ?? ''"
      :student="student"
      :courses="courses"
      :can-write="canWrite"
      @changed="onChanged"
      @notice="onNotice"
    />

    <StudentDues :provider-id="pid ?? ''" :student-id="student.id" />
    <section aria-labelledby="stu-attendance" class="block later surface">
      <h2 id="stu-attendance">{{ t.students.later.attendance }}</h2>
      <ul v-if="attendanceCourses.length" class="att-links" data-test="attendance-links">
        <li v-for="c in attendanceCourses" :key="c.id">
          <span class="att-course">{{ c.name }}</span>
          <RouterLink :to="`/panel/courses/${encodeURIComponent(c.id)}/attendance`" :aria-label="t.students.later.attendanceLinkLabel(c.name)">{{ t.students.later.attendanceLink }}</RouterLink>
        </li>
      </ul>
      <p class="muted">{{ t.students.later.attendanceText }}</p>
    </section>
    <StudentEquipment :provider-id="pid ?? ''" :student-id="student.id" />

    <section v-if="canWrite" aria-labelledby="stu-remove" class="block surface">
      <h2 id="stu-remove">{{ t.students.remove.title }}</h2>
      <p class="hint">{{ deleteRule }}</p>
      <button v-if="canDeleteStudent(student.source)" type="button" class="btn danger" :disabled="busy !== null" @click="deleteOpen = true">
        {{ t.students.remove.button }}
      </button>
    </section>

    <div v-if="dirty && canWrite" class="save-bar" role="region" :aria-label="t.students.page.unsaved">
      <p>{{ t.students.page.unsaved }}</p>
      <div class="btn-row">
        <button type="button" class="btn quiet" :disabled="busy !== null" @click="discard">{{ t.students.page.discard }}</button>
        <button type="button" class="btn" :disabled="busy !== null" @click="save">{{ busy === 'save' ? t.provider.saving : t.provider.save }}</button>
      </div>
    </div>

    <ConfirmDialog
      :open="deleteOpen"
      :title="t.students.remove.dialogTitle(fullName)"
      :text="t.students.remove.dialogText"
      :busy="busy === 'delete'"
      @confirm="confirmDelete"
      @cancel="deleteOpen = false"
    />
  </template>
</template>

<style scoped>
.head { margin-bottom: var(--s4); }
.head h1 { margin: 0 0 var(--s1); }
.name { margin: 0 0 var(--s2); font-size: var(--fs-section); font-weight: 600; overflow-wrap: anywhere; }
.line { margin: 0; }
.facts { display: grid; grid-template-columns: minmax(8rem, max-content) minmax(0, 1fr); gap: var(--s1) var(--s4); margin: 0 0 var(--s4); }
.facts dt { color: var(--muted); }
.facts dd { margin: 0; }
.student-form { max-width: var(--w-form); }
.block { margin-bottom: var(--s4); }
.block h2 { margin-bottom: var(--s3); }
.hint { margin: 0 0 var(--s3); color: var(--muted); }
.later p { margin: 0; }
.att-links { list-style: none; margin: 0 0 var(--s3); padding: 0; }
.att-links li { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s1) var(--s4); min-height: var(--target); }
.att-course { overflow-wrap: anywhere; }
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
  background: var(--raised);
  border-radius: var(--radius-card);
}
.save-bar p { margin: 0; font-weight: var(--fw-label); }
@media (max-width: 599px) {
  .facts { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .facts dd { margin-bottom: var(--s2); }
}
</style>
