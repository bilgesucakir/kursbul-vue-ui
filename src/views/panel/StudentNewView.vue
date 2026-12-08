<script setup lang="ts">
/**
 * Öğrenci ekle (docs/tabs/panel-students.md section 3, API doc 30): a student added by hand. Name and the full birth date are
 * required; under 18 a guardian with a phone or an email too. Courses are optional, each with a start date and, when the course
 * has an active İndirim, the tick "İndirimli fiyat bu öğrenciye kalsın". No health data.
 * Courses that start today are sent with the student in one request (all or nothing); with another start date or the kept
 * price the student is saved first and each course is enrolled in turn.
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { courseApi } from '@/api/courses'
import { studentApi } from '@/api/students'
import type { CourseSummary } from '@/api/types'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import StudentCoursePicker from '@/components/panel/student/StudentCoursePicker.vue'
import StudentFormFields from '@/components/panel/student/StudentFormFields.vue'
import StudentPlanNotice from '@/components/panel/student/StudentPlanNotice.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import { setFlash } from '@/auth/flash'
import { useNotice } from '@/composables/useNotice'
import { errorMessage, t } from '@/i18n'
import {
  emptyStudentForm,
  enrollable,
  fieldForStudentErrorCode,
  planEnrolments,
  toCreateRequest,
  validateChoices,
  validateStudent,
} from '@/panel/studentForm'
import type { CourseChoice, StudentErrors } from '@/panel/studentForm'
import { useStudentPlan } from '@/panel/studentPlan'
import { useProviderId } from '@/panel/useProviderId'

const router = useRouter()
const pid = useProviderId()
const plan = useStudentPlan()
const { notice, show, clear, focusFirstError } = useNotice()

const form = reactive(emptyStudentForm())
const errors = ref<StudentErrors>({})
const choices = ref<CourseChoice[]>([])
const choiceErrors = ref<Record<string, string>>({})
const attempted = ref(false)
const busy = ref(false)

const courses = ref<CourseSummary[]>([])
const coursesState = ref<'loading' | 'ready' | 'error'>('loading')

async function loadCourses(): Promise<void> {
  const id = pid.value
  if (!id) return
  coursesState.value = 'loading'
  try {
    // Archived courses take no new students; drafts do (API doc 30). The first 100 courses are offered.
    courses.value = (await courseApi.list(id, { size: 100, sort: 'NAME_ASC' })).items.filter(enrollable)
    coursesState.value = 'ready'
  } catch {
    courses.value = []
    coursesState.value = 'error' // the student can still be added without a course
  }
}
onMounted(loadCourses)
watch(pid, loadCourses)

// After a first try, the checks run again while the person types, so a fixed field loses its message.
watch(
  [form, choices],
  () => {
    if (!attempted.value) return
    errors.value = { ...validateStudent(form), ...(errors.value.courses ? { courses: errors.value.courses } : {}) }
    choiceErrors.value = validateChoices(choices.value)
  },
  { deep: true },
)

const groupError = computed(() => errors.value.courses ?? null)

async function submit(): Promise<void> {
  const id = pid.value
  if (!id || busy.value) return
  clear()
  attempted.value = true
  errors.value = validateStudent(form)
  choiceErrors.value = validateChoices(choices.value)
  if (Object.keys(errors.value).length || Object.keys(choiceErrors.value).length) {
    show('error', t.validation.fixFields)
    await focusFirstError(document.getElementById('main'))
    return
  }
  busy.value = true
  const enrolPlan = planEnrolments(choices.value)
  try {
    if (enrolPlan.mode === 'atomic') {
      const created = await studentApi.create(id, toCreateRequest(form, enrolPlan.courseIds))
      setFlash('studentCreated')
      await router.replace(`/panel/students/${encodeURIComponent(created.id)}`)
      return
    }
    const created = await studentApi.create(id, toCreateRequest(form))
    // The student exists now. A course that refuses is reported on the student page, where it can be tried again.
    let failed = false
    for (const item of enrolPlan.items) {
      try {
        await studentApi.enrol(id, created.id, {
          courseId: item.courseId,
          ...(item.startDate ? { startDate: item.startDate } : {}),
          ...(item.keepDiscountedPrice ? { keepDiscountedPrice: true } : {}),
        })
      } catch {
        failed = true
      }
    }
    setFlash(failed ? 'studentCreatedPartial' : 'studentCreated')
    await router.replace(`/panel/students/${encodeURIComponent(created.id)}`)
  } catch (e) {
    const code = e instanceof ApiError ? e.code : ''
    const field = fieldForStudentErrorCode(code, form)
    if (field) {
      errors.value = { [field]: errorMessage(e) }
      show('error', t.validation.fixFields)
      await focusFirstError(document.getElementById('main'))
    } else {
      show('error', errorMessage(e))
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <PageHeader :title="t.students.newTitle" />
  <NoticeBar :notice="notice" />

  <template v-if="plan.planBlocked.value">
    <StudentPlanNotice />
    <RouterLink to="/panel/students" class="btn secondary">{{ t.students.backToList }}</RouterLink>
  </template>
  <EmptyState v-else-if="!plan.canWrite.value && plan.loaded.value" :title="t.errors.byCode.FORBIDDEN!" :level="2">
    <RouterLink to="/panel/students" class="btn secondary">{{ t.students.backToList }}</RouterLink>
  </EmptyState>

  <form v-else class="student-form" novalidate @submit.prevent="submit">
    <StudentFormFields :form="form" :errors="errors" />
    <StudentCoursePicker v-model="choices" :courses="courses" :state="coursesState" :errors="choiceErrors" :group-error="groupError" />
    <div class="btn-row">
      <button type="submit" class="btn" :disabled="busy">{{ busy ? t.students.form.saving : t.students.form.submit }}</button>
      <RouterLink to="/panel/students" class="btn quiet">{{ t.students.form.cancel }}</RouterLink>
    </div>
  </form>
</template>

<style scoped>
.student-form { max-width: var(--w-form); }
</style>
