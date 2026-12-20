<script setup lang="ts">
/**
 * Ver (`/panel/equipment/:itemId/give`, API doc 34 and doc 29 section 8): give an item to students. The person must choose whether it
 * comes back (Geri alınacak, a loan) or not (Geri alınmayacak, given for good: the total goes down); there is no default. Then who:
 * chosen students (1 to 200, a quantity each) or every student of a course (one quantity each). The dates, a note, the sum against
 * "Depoda" and the refusals are checked here first; the API checks again and answers 409 EQUIPMENT_NOT_AVAILABLE with the numbers.
 * All or nothing. `?studentId=` pre-adds a student.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { courseApi } from '@/api/courses'
import { equipmentApi } from '@/api/equipment'
import { studentApi } from '@/api/students'
import type { CourseSummary } from '@/api/types'
import ChoiceGroup from '@/components/panel/equipment/ChoiceGroup.vue'
import EquipmentPlanNotice from '@/components/panel/equipment/EquipmentPlanNotice.vue'
import GiveStudents from '@/components/panel/equipment/GiveStudents.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import DateField from '@/components/ui/DateField.vue'
import FormField from '@/components/ui/FormField.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { useNotice } from '@/composables/useNotice'
import { t } from '@/i18n'
import { turkishNow } from '@/panel/attendanceTime'
import { addStudentRow, emptyGiveForm, firstQuery, giveSum, hasGiveErrors, safeFromPath, studentFullName, toGiveRequest, validateGive } from '@/panel/equipmentForm'
import type { GiveErrors, GiveForm } from '@/panel/equipmentForm'
import { equipmentErrorMessage } from '@/panel/equipmentErrors'
import { setEquipmentFlash } from '@/panel/equipmentFlash'
import { useEquipmentItem } from '@/panel/useEquipmentItem'
import { useEquipmentPlan } from '@/panel/studentPlan'

const route = useRoute()
const router = useRouter()
const { pid, itemId, item, status, loadError, load } = useEquipmentItem()
const plan = useEquipmentPlan()
const { notice, show, clear, focusTitle, focusFirstError } = useNotice()

const today = turkishNow().date
const form = reactive<GiveForm>(emptyGiveForm(today))
const attempted = ref(false)
const busy = ref(false)
const serverErrors = ref<Partial<GiveErrors>>({})

const available = computed(() => item.value?.availableQuantity ?? 0)
const back = computed(() => safeFromPath(route.query.from, `/panel/equipment/${encodeURIComponent(itemId.value)}`))
const kind = computed({
  get: () => (form.returnable === null ? '' : form.returnable ? 'yes' : 'no'),
  set: (v: string) => {
    form.returnable = v === 'yes' ? true : v === 'no' ? false : null
  },
})
const who = computed({
  get: () => form.mode,
  set: (v: string) => {
    form.mode = v === 'course' ? 'course' : 'students'
  },
})
const kindOptions = computed(() => [
  { value: 'yes', label: t.equipment.give.returnable, hint: t.equipment.give.returnableHint },
  { value: 'no', label: t.equipment.give.notReturnable, hint: t.equipment.give.notReturnableHint },
])
const whoOptions = computed(() => [
  { value: 'students', label: t.equipment.give.whoStudents },
  { value: 'course', label: t.equipment.give.whoCourse },
])

const errors = computed<GiveErrors>(() => {
  if (!attempted.value) return { rows: {} }
  const e = validateGive(form, available.value, today)
  return { ...e, ...serverErrors.value, rows: e.rows }
})
watch(form, () => (serverErrors.value = {}), { deep: true })

const sum = computed(() => giveSum(form))
const showSum = computed(() => form.mode === 'students' && form.rows.length > 0)

// ---- the courses, read when the person chooses "a course" ----

const courses = ref<CourseSummary[]>([])
const coursesLoaded = ref(false)
async function loadCourses(): Promise<void> {
  const id = pid.value
  if (!id || coursesLoaded.value) return
  try {
    courses.value = (await courseApi.list(id, { size: 100, sort: 'NAME_ASC' })).items
    coursesLoaded.value = true
  } catch (e) {
    show('error', equipmentErrorMessage(e))
  }
}
watch(
  () => form.mode,
  (m) => {
    if (m === 'course') void loadCourses()
  },
)

// ---- ?studentId= : the student is already in the list ----

async function prefillStudent(): Promise<void> {
  const id = pid.value
  const sid = firstQuery(route.query.studentId)
  if (!id || !sid) return
  try {
    const s = await studentApi.get(id, sid)
    form.rows = addStudentRow(form.rows, { id: s.id, name: studentFullName(s.firstName, s.lastName) || t.equipment.unnamedStudent })
  } catch {
    // not found or not readable: the person can search for the student
  }
}
onMounted(() => void prefillStudent())

// ---- save ----

async function save(): Promise<void> {
  const id = pid.value
  const current = item.value
  if (!id || !current || busy.value || plan.planBlocked.value) return
  clear()
  attempted.value = true
  const e = validateGive(form, available.value, today)
  if (hasGiveErrors(e)) {
    show('error', t.validation.fixFields)
    await focusFirstError(document.getElementById('main'))
    return
  }
  busy.value = true
  try {
    const req = toGiveRequest(form)
    const res = req.kind === 'course' ? await equipmentApi.giveCourse(id, current.id, req.body) : await equipmentApi.give(id, current.id, req.body)
    setEquipmentFlash({
      kind: 'given',
      name: res.item.name,
      quantity: res.loans.reduce((n, l) => n + l.quantity, 0),
      students: res.loans.length,
      returnable: form.returnable === true,
    })
    await router.push(back.value)
    return
  } catch (err) {
    const code = err instanceof ApiError ? err.code : ''
    if (code === 'EQUIPMENT_COURSE_HAS_NO_STUDENTS') {
      serverErrors.value = { courseId: equipmentErrorMessage(err) }
      show('error', t.validation.fixFields)
      await focusFirstError(document.getElementById('main'))
    } else {
      // somebody else may have given the pieces meanwhile: show the fresh "Depoda"
      if (code === 'EQUIPMENT_NOT_AVAILABLE') await load(true)
      show('error', equipmentErrorMessage(err))
      await focusTitle()
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <SkeletonRows v-if="status === 'loading'" :rows="3" />
  <ErrorState v-else-if="status === 'error'" :message="loadError" @retry="load()" />
  <EmptyState v-else-if="status === 'missing'" :level="1" :title="t.equipment.notFoundTitle" :text="t.equipment.notFoundText">
    <RouterLink to="/panel/equipment" class="btn">{{ t.equipment.backToList }}</RouterLink>
  </EmptyState>
  <template v-else-if="item">
    <header class="head">
      <h1>{{ t.equipment.give.title }}</h1>
      <p class="item-line"><strong>{{ item.name }}</strong></p>
      <p class="available" data-test="available">{{ t.equipment.give.available(item.availableQuantity) }}</p>
    </header>
    <NoticeBar :notice="notice" />
    <EquipmentPlanNotice v-if="plan.planBlocked.value" />
    <div v-else-if="item.availableQuantity === 0" class="alert info" role="note" data-test="none-available">
      <p>{{ t.equipment.give.noneAvailable }}</p>
      <RouterLink :to="{ path: `/panel/equipment/${encodeURIComponent(item.id)}/increase`, query: { from: route.fullPath } }" class="btn"><AppIcon name="plus" />{{ t.equipment.list.increase }}</RouterLink>
    </div>
    <form v-else class="form surface" novalidate @submit.prevent="save">
      <ChoiceGroup v-model="kind" :legend="t.equipment.give.kindLegend" :options="kindOptions" :error="errors.returnable" data-test="kind" />
      <ChoiceGroup v-model="who" :legend="t.equipment.give.whoLegend" :options="whoOptions" inline data-test="who" />

      <GiveStudents
        v-if="form.mode === 'students'"
        v-model:rows="form.rows"
        :provider-id="pid ?? ''"
        :row-errors="errors.rows"
        :error="errors.who"
        @failed="(m: string) => show('error', m)"
      />
      <template v-else>
        <FormField :label="t.equipment.give.course" :error="errors.courseId" width="short" v-slot="f">
          <select :id="f.id" v-model="form.courseId" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="course">
            <option value="">{{ t.equipment.give.courseChoose }}</option>
            <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </FormField>
        <FormField :label="t.equipment.give.courseQuantity" :error="errors.courseQuantity" width="num" v-slot="f">
          <input :id="f.id" v-model="form.courseQuantity" type="text" inputmode="numeric" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="course-quantity" />
        </FormField>
      </template>

      <p v-if="showSum" class="sum" aria-live="polite" data-test="sum">{{ t.equipment.give.sum(sum, item.availableQuantity) }}</p>
      <p v-if="errors.sum" class="sum-error" role="alert" data-test="sum-error">{{ errors.sum }}</p>

      <div class="dates field-row">
        <FormField :label="t.equipment.give.givenOn" :error="errors.givenOn" width="date" v-slot="f">
          <DateField v-model="form.givenOn" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" :max="today" data-test="given-on" />
        </FormField>
        <FormField v-if="form.returnable === true" :label="t.equipment.give.expectedBackOn" optional :error="errors.expectedBackOn" width="date" v-slot="f">
          <DateField v-model="form.expectedBackOn" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" :min="form.givenOn || today" data-test="expected-on" />
        </FormField>
      </div>
      <FormField :label="t.equipment.give.note" optional :hint="t.equipment.form.noteHint" :error="errors.note" v-slot="f">
        <textarea :id="f.id" v-model="form.note" rows="2" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="note" />
      </FormField>

      <p class="muted all-or-nothing">{{ t.equipment.give.allOrNothing }}</p>
      <div class="btn-row">
        <button type="submit" class="btn" :disabled="busy" data-test="save"><AppIcon name="apply" />{{ busy ? t.equipment.give.saving : t.equipment.give.save }}</button>
        <RouterLink :to="back" class="btn quiet">{{ t.equipment.cancel }}</RouterLink>
      </div>
    </form>
  </template>
</template>

<style scoped>
.head { margin-bottom: var(--gap-block); }
.head h1 { margin: 0 0 var(--s1); }
.item-line { margin: 0; font-size: var(--fs-item); overflow-wrap: anywhere; }
.available { margin: var(--s1) 0 0; font-weight: var(--fw-strong); }
.form { max-width: var(--w-form); }
.item-line strong { font-weight: var(--fw-strong); }
.alert p { margin: 0 0 var(--s3); }
.sum { margin: 0 0 var(--s2); font-weight: var(--fw-strong); }
.sum-error { margin: 0 0 var(--s4); color: var(--error); font-weight: var(--fw-label); }
.dates { margin-bottom: var(--gap-block); }
.all-or-nothing { margin: 0 0 var(--s4); }
</style>
