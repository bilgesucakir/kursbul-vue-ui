<script setup lang="ts">
/**
 * One student (docs/tabs/panel-students.md section 4, API doc 30): details with edit and version handling, status, the courses
 * with their enrolments and Kişisel ücret, delete (manual students only), the Aidat history (StudentDues), the Malzeme section (StudentEquipment)
 * and the Yoklama history (StudentAttendance: summary and a paged list across the courses). Everything is readable on every plan; writes are hidden without STUDENT_MANAGEMENT.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import BackLink from '@/components/ui/BackLink.vue'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { courseApi } from '@/api/courses'
import { studentApi } from '@/api/students'
import type { CourseSummary, Student } from '@/api/types'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import StudentAttendance from '@/components/panel/student/StudentAttendance.vue'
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
import UnsavedDialog from '@/components/ui/UnsavedDialog.vue'
import { flashText, setFlash, takeFlash } from '@/auth/flash'
import { useNotice } from '@/composables/useNotice'
import { useUnsavedGuard } from '@/composables/useUnsavedGuard'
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
if (flash) show('success', flashText(flash))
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
const unsaved = useUnsavedGuard(() => status.value === 'ready' && dirty.value && canWrite.value)
/** The student's courses (every enrolment, open or ended, once per course): the course filter of the Yoklama section. */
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

/** The courses are needed only for the "enrol in another course" list (the price next to Kişisel ücret comes with each enrolment). */
async function loadCourses(): Promise<void> {
  const id = pid.value
  if (!id) return
  try {
    courses.value = (await courseApi.list(id, { size: 100, sort: 'NAME_ASC' })).items
  } catch {
    courses.value = [] // the list of other courses is then empty; the page still works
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

// ---- delete (manual students only; for the others the section is not shown, owner 2026-12-24) ----

const deleteOpen = ref(false)

async function confirmDelete(): Promise<void> {
  const id = pid.value
  if (!id || !student.value) return
  busy.value = 'delete'
  clear()
  try {
    await studentApi.remove(id, student.value.id)
    setFlash('studentDeleted')
    unsaved.release()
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

    <dl class="facts flat surface">
      <dt>{{ t.students.page.source }}</dt>
      <dd>{{ t.students.list.sources[student.source] }}</dd>
      <dt>{{ t.students.page.inApp }}</dt>
      <dd>{{ student.linkedToAccount ? t.students.page.inAppYes : t.students.page.inAppNo }}</dd>
    </dl>

    <form class="student-form" novalidate @submit.prevent="save">
      <StudentFormFields :key="fillCount" :form="form" :errors="errors" :disabled="!canWrite" />
    </form>

    <section v-if="canWrite" aria-labelledby="stu-status" class="block sec-status">
      <h2 id="stu-status">{{ t.students.page.statusTitle }}</h2>
      <div class="surface">
        <p class="hint">{{ t.students.page.passiveHint }}</p>
        <button
          v-if="student.status === 'ACTIVE'"
          type="button"
          class="btn warn"
          :disabled="busy !== null"
          @click="changeStatus('PASSIVE')"
        >
          {{ busy === 'status' ? t.students.page.working : t.students.page.makePassive }}
        </button>
        <button v-else type="button" class="btn secondary" :disabled="busy !== null" @click="changeStatus('ACTIVE')">
          {{ busy === 'status' ? t.students.page.working : t.students.page.makeActive }}
        </button>
      </div>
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
    <StudentAttendance :provider-id="pid ?? ''" :student-id="student.id" :courses="attendanceCourses" />
    <StudentEquipment :provider-id="pid ?? ''" :student-id="student.id" />

    <section v-if="canWrite && canDeleteStudent(student.source)" aria-labelledby="stu-remove" class="block sec-remove">
      <h2 id="stu-remove">{{ t.students.remove.title }}</h2>
      <div class="surface">
        <p class="hint">{{ t.students.remove.ruleManual }}</p>
        <button type="button" class="btn danger" :disabled="busy !== null" @click="deleteOpen = true">
          <AppIcon name="x-circle" />{{ t.students.remove.button }}
        </button>
      </div>
    </section>

    <div v-if="dirty && canWrite" class="save-bar" role="region" :aria-label="t.students.page.unsaved">
      <p>{{ t.students.page.unsaved }}</p>
      <div class="btn-row">
        <button type="button" class="btn quiet" :disabled="busy !== null" @click="discard">{{ t.students.page.discard }}</button>
        <button type="button" class="btn" :disabled="busy !== null" @click="save"><AppIcon name="check" />{{ busy === 'save' ? t.provider.saving : t.provider.save }}</button>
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
    <UnsavedDialog :guard="unsaved" />
  </template>
</template>

<style scoped>
.head { margin-bottom: var(--gap-block); }
.head h1 { margin: 0 0 var(--s1); font-size: var(--fs-title); }
.name { margin: 0 0 var(--s2); font-size: var(--fs-item); font-weight: var(--fw-label); overflow-wrap: anywhere; }
.line { margin: 0; }
/* owner 2026-12-24: every section as wide as the facts card above, with the same gap under that card as between sections */
.student-form { max-width: none; }
.facts { margin: 0 0 var(--gap-block); }
.block { margin-bottom: var(--gap-block); }
.block h2 { display: flex; align-items: center; gap: var(--s2); margin-bottom: var(--s3); font-size: var(--fs-item); }
.block h2::before { content: ''; flex: none; width: var(--s3); height: var(--s3); border-radius: 50%; background: var(--accent); } /* a small dot in the section's type colour */
.sec-status { --accent: var(--d3-type-education); }
.sec-remove { --accent: var(--d3-type-art); }
.hint { margin: 0 0 var(--s3); color: var(--muted); }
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
  /* owner 2026-12-24: a yellowish bar, no stripe at the side; the soft yellow over --raised keeps it opaque while it sticks */
  background: linear-gradient(var(--warning-soft), var(--warning-soft)), var(--raised);
  border-radius: var(--card-radius);
}
.save-bar p { margin: 0; font-weight: var(--fw-label); }
</style>
