<script setup lang="ts">
/**
 * The courses of one student (API doc 30, doc 33 section 10): each enrolment with its start and end, first aidat period and
 * Kişisel ücret next to the course's regular price (read from the enrolment itself, API doc 30); change the dates and the personal price, end an enrolment, enrol in
 * another course. An enrolment an application opened is ended through the application, so it has no end button here.
 * The page owns the student; this part asks it to reload after every change and sends its messages up.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { computed, ref } from 'vue'
import { ApiError } from '@/api/client'
import { studentApi } from '@/api/students'
import type { CourseSummary, Enrolment, Student } from '@/api/types'
import DateField from '@/components/ui/DateField.vue'
import FormField from '@/components/ui/FormField.vue'
import { formatDay, formatLira, formatMonth, todayIso } from '@/format'
import { errorMessage, lang, t } from '@/i18n'
import {
  amountToInput,
  canEndEnrolmentHere,
  checkStartDate,
  enrollable,
  parsePersonalAmount,
  validateEnrolmentEdit,
} from '@/panel/studentForm'
import type { EnrolmentEditErrors, EnrolmentEditForm } from '@/panel/studentForm'
import { typeTone } from '@/panel/typeTone'

const props = defineProps<{ providerId: string; student: Student; courses: CourseSummary[]; canWrite: boolean }>()
const emit = defineEmits<{ changed: []; notice: [kind: 'success' | 'error', text: string] }>()

const courseById = computed(() => new Map(props.courses.map((c) => [c.id, c])))
/** The course's type colour (a dot before its name and a slim bar on the card). */
const tone = (courseId: string): string => typeTone(courseById.value.get(courseId)?.type)
const open = computed(() => props.student.enrolments.filter((e) => e.open))
const ended = computed(() => props.student.enrolments.filter((e) => !e.open))

/** "1.200 TL / ay": the course's regular price (not the discounted one), the line shown next to the personal price. The enrolment carries it. */
function coursePrice(e: Enrolment): string {
  if (e.courseFree) return t.students.enrol.courseFree
  if (e.coursePriceAmount === null) return t.students.enrol.courseUnknown
  const unit = e.courseBillingPeriod ? t.courses.perUnit[e.courseBillingPeriod] : ''
  return t.students.enrol.coursePrice(`${formatLira(e.coursePriceAmount)}${unit ? ' ' + unit : ''}`)
}

const sourceText = (e: Enrolment): string =>
  e.source === 'APPLICATION' ? t.students.enrol.sourceApplication : e.source === 'JOIN_CODE' ? t.students.enrol.sourceJoin : t.students.enrol.sourceManual

const busy = ref(false)

// ---- change the dates and the personal price ----

const editing = ref<string | null>(null)
const edit = ref<EnrolmentEditForm>({ startDate: '', firstDuesPeriodStart: '', personalAmount: '' })
const editErrors = ref<EnrolmentEditErrors>({})

function startEdit(e: Enrolment): void {
  editing.value = e.id
  ending.value = null
  edit.value = {
    startDate: e.startDate,
    firstDuesPeriodStart: e.firstDuesPeriodStart ?? '',
    personalAmount: amountToInput(e.personalAmount, lang.value === 'tr'),
  }
  editErrors.value = {}
}

async function saveEdit(e: Enrolment, removeAmount = false): Promise<void> {
  if (busy.value) return
  const form = removeAmount ? { ...edit.value, personalAmount: '' } : edit.value
  editErrors.value = validateEnrolmentEdit(form, e.courseFree)
  if (Object.keys(editErrors.value).length) return
  busy.value = true
  try {
    await studentApi.updateEnrolment(props.providerId, props.student.id, e.id, {
      startDate: form.startDate,
      firstDuesPeriodStart: form.firstDuesPeriodStart || null,
      personalAmount: parsePersonalAmount(form.personalAmount).value,
    })
    editing.value = null
    emit('notice', 'success', removeAmount ? t.students.enrol.amountRemoved : t.students.enrol.saved)
    emit('changed')
  } catch (err) {
    const code = err instanceof ApiError ? err.code : ''
    const field: keyof EnrolmentEditErrors | null =
      code === 'PERSONAL_AMOUNT_ON_FREE_COURSE' || code === 'VALIDATION_FAILED' ? 'personalAmount' : code === 'INVALID_START_DATE' ? 'startDate' : code === 'INVALID_FIRST_DUES_PERIOD' ? 'firstDuesPeriodStart' : null
    if (field) editErrors.value = { [field]: errorMessage(err) }
    else emit('notice', 'error', errorMessage(err))
  } finally {
    busy.value = false
  }
}

// ---- end an enrolment ----

const ending = ref<string | null>(null)
const endDate = ref('')
const endError = ref<string | null>(null)

function startEnd(e: Enrolment): void {
  ending.value = e.id
  editing.value = null
  endDate.value = ''
  endError.value = null
}

async function confirmEnd(e: Enrolment): Promise<void> {
  if (busy.value) return
  const bad = checkStartDate(endDate.value)
  if (bad || (endDate.value && endDate.value > todayIso())) {
    endError.value = errorMessage(new ApiError(400, 'INVALID_END_DATE', ''))
    return
  }
  busy.value = true
  try {
    await studentApi.endEnrolment(props.providerId, props.student.id, e.id, endDate.value || undefined)
    ending.value = null
    emit('notice', 'success', t.students.enrol.endedDone)
    emit('changed')
  } catch (err) {
    if (err instanceof ApiError && err.code === 'INVALID_END_DATE') endError.value = errorMessage(err)
    else emit('notice', 'error', errorMessage(err))
  } finally {
    busy.value = false
  }
}

// ---- enrol in another course ----

const choices = computed(() => {
  const openIds = new Set(open.value.map((e) => e.courseId))
  return props.courses.filter((c) => enrollable(c) && !openIds.has(c.id))
})
const addCourse = ref('')
const addStart = ref('')
const addKeep = ref(false)
const addError = ref<string | null>(null)
const addCourseError = ref<string | null>(null)
const picked = computed(() => courseById.value.get(addCourse.value) ?? null)

function pick(id: string): void {
  addCourse.value = id
  addKeep.value = false
  addCourseError.value = null
}

async function enrol(): Promise<void> {
  if (busy.value) return
  addError.value = checkStartDate(addStart.value)
  addCourseError.value = addCourse.value ? null : t.provider.choose
  if (addError.value || addCourseError.value) return
  busy.value = true
  try {
    await studentApi.enrol(props.providerId, props.student.id, {
      courseId: addCourse.value,
      ...(addStart.value ? { startDate: addStart.value } : {}),
      ...(picked.value?.hasActiveDiscount && addKeep.value ? { keepDiscountedPrice: true } : {}),
    })
    addCourse.value = ''
    addStart.value = ''
    addKeep.value = false
    emit('notice', 'success', t.students.enrol.added)
    emit('changed')
  } catch (err) {
    const code = err instanceof ApiError ? err.code : ''
    if (code === 'INVALID_START_DATE') addError.value = errorMessage(err)
    else emit('notice', 'error', errorMessage(err))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section aria-labelledby="stu-courses" class="enrolments">
    <h2 id="stu-courses">{{ t.students.enrol.title }}</h2>
    <div class="surface">
      <p v-if="student.enrolments.length === 0" class="muted">{{ t.students.enrol.none }}</p>

      <ul v-if="student.enrolments.length" class="list" :aria-label="t.students.enrol.title">
        <li v-for="e in [...open, ...ended]" :key="e.id" :class="['item', 'tbar', tone(e.courseId)]" :data-test="`enrolment-${e.id}`">
          <div class="head">
            <span class="course-line"><span class="tdot" aria-hidden="true"></span><RouterLink :to="`/panel/courses/${encodeURIComponent(e.courseId)}`" class="course">{{ e.courseName }}</RouterLink></span>
            <span :class="['pill', { ok: e.open }]"><span class="dot" aria-hidden="true" />{{ e.open ? t.students.enrol.open : t.students.enrol.ended }}</span>
          </div>
          <p class="muted source">{{ sourceText(e) }}</p>

          <dl class="facts flat">
            <dt>{{ t.students.enrol.start }}</dt>
            <dd>{{ formatDay(e.startDate) }}</dd>
            <template v-if="e.endDate">
              <dt>{{ t.students.enrol.end }}</dt>
              <dd>{{ formatDay(e.endDate) }}</dd>
            </template>
            <dt>{{ t.students.enrol.firstDues }}</dt>
            <dd>{{ e.firstDuesPeriodStart ? formatMonth(e.firstDuesPeriodStart) : t.students.enrol.firstDuesDefault }}</dd>
            <dt>{{ t.students.enrol.personalAmount }}</dt>
            <dd data-test="personal-amount">
              <template v-if="e.personalAmount !== null">{{ formatLira(e.personalAmount) }}</template>
              <template v-else>{{ t.students.enrol.usesCoursePrice }}</template>
              <span class="muted block">{{ coursePrice(e) }}</span>
            </dd>
          </dl>

          <!-- change the dates and the personal price -->
          <form v-if="editing === e.id" class="inline" novalidate @submit.prevent="saveEdit(e)">
            <FormField :label="t.students.enrol.start" :error="editErrors.startDate" width="date" v-slot="f">
              <DateField v-model="edit.startDate" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" />
            </FormField>
            <FormField :label="t.students.enrol.firstDues" optional width="date" :hint="t.students.enrol.firstDuesHint" :error="editErrors.firstDuesPeriodStart" v-slot="f">
              <DateField v-model="edit.firstDuesPeriodStart" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" />
            </FormField>
            <FormField
              v-if="!e.courseFree"
              :label="t.students.enrol.personalAmount"
              optional
              :hint="`${t.students.enrol.personalAmountHint} ${coursePrice(e)}.`"
              :error="editErrors.personalAmount"
              width="money"
              v-slot="f"
            >
              <input :id="f.id" v-model="edit.personalAmount" type="text" inputmode="decimal" autocomplete="off" maxlength="14" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
            </FormField>
            <p v-else class="muted">{{ t.students.enrol.freeCourse }}</p>
            <div class="btn-row">
              <button type="submit" class="btn" :disabled="busy"><AppIcon name="check" />{{ busy ? t.students.enrol.saving : t.students.enrol.save }}</button>
              <button v-if="e.personalAmount !== null" type="button" class="btn secondary rm" :disabled="busy" @click="saveEdit(e, true)"><AppIcon name="x-circle" />{{ t.students.enrol.removeAmount }}</button>
              <button type="button" class="btn quiet" :disabled="busy" @click="editing = null">{{ t.students.enrol.cancel }}</button>
            </div>
          </form>

          <!-- end the enrolment -->
          <form v-else-if="ending === e.id" class="inline" novalidate @submit.prevent="confirmEnd(e)">
            <FormField :label="t.students.enrol.endDate" optional width="date" :hint="t.students.enrol.endHint" :error="endError" v-slot="f">
              <DateField v-model="endDate" :id="f.id" :max="todayIso()" :invalid="!!f.invalid" :describedby="f.describedby" />
            </FormField>
            <div class="btn-row">
              <button type="submit" class="btn" :disabled="busy"><AppIcon name="check" />{{ busy ? t.students.page.working : t.students.enrol.endConfirm }}</button>
              <button type="button" class="btn quiet" :disabled="busy" @click="ending = null">{{ t.students.enrol.cancel }}</button>
            </div>
          </form>

          <template v-else-if="e.open">
            <div v-if="canWrite" class="btn-row">
              <button type="button" class="btn secondary" :aria-label="`${t.students.enrol.edit}: ${e.courseName}`" @click="startEdit(e)"><AppIcon name="pencil" />{{ t.students.enrol.edit }}</button>
              <button v-if="canEndEnrolmentHere(e)" type="button" class="btn quiet rm" :aria-label="`${t.students.enrol.endTitle}: ${e.courseName}`" @click="startEnd(e)"><AppIcon name="x-circle" />{{ t.students.enrol.endTitle }}</button>
            </div>
            <p v-if="canWrite && !canEndEnrolmentHere(e)" class="muted">{{ t.students.enrol.fromApplication }}</p>
          </template>
        </li>
      </ul>

      <!-- enrol in another course -->
      <template v-if="canWrite">
        <h3 class="add-title">{{ t.students.enrol.addTitle }}</h3>
        <p v-if="student.status === 'PASSIVE'" class="muted">{{ t.students.enrol.passiveCannot }}</p>
        <p v-else-if="choices.length === 0" class="muted">{{ t.students.enrol.noOther }}</p>
        <form v-else class="inline" novalidate @submit.prevent="enrol">
          <FormField :label="t.students.enrol.course" :error="addCourseError" v-slot="f">
            <select :id="f.id" :value="addCourse" :aria-describedby="f.describedby" :aria-invalid="f.invalid" @change="pick(($event.target as HTMLSelectElement).value)">
              <option value="">{{ t.provider.choose }}</option>
              <option v-for="c in choices" :key="c.id" :value="c.id">{{ c.name }}</option>
            </select>
          </FormField>
          <FormField :label="t.students.form.startDate" optional width="date" :hint="t.students.form.startDateHint" :error="addError" v-slot="f">
            <DateField v-model="addStart" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" />
          </FormField>
          <label v-if="picked?.hasActiveDiscount" class="check">
            <input v-model="addKeep" type="checkbox" />
            <span>
              {{ t.students.form.keepDiscount }}
              <span class="muted block">{{ t.students.form.keepDiscountHint(picked.discountedPriceAmount !== null ? formatLira(picked.discountedPriceAmount) : '') }}</span>
            </span>
          </label>
          <div class="btn-row">
            <button type="submit" class="btn" :disabled="busy"><AppIcon name="plus" />{{ busy ? t.students.enrol.adding : t.students.enrol.add }}</button>
          </div>
        </form>
      </template>
    </div>
  </section>
</template>

<style scoped>
.enrolments { margin-bottom: var(--s4); }
.enrolments { --accent: var(--d3-type-education); }
.enrolments h2 { display: flex; align-items: center; gap: var(--s2); margin-bottom: var(--s3); font-size: var(--fs-item); }
.enrolments h2::before { content: ''; flex: none; width: var(--s3); height: var(--s3); border-radius: 50%; background: var(--accent); } /* a small dot in the section's type colour */
.list { list-style: none; margin: 0 0 var(--s4); padding: 0; display: grid; gap: var(--s3); }
.item { padding: var(--s3) var(--s4); background: var(--bg); border-radius: var(--card-radius); }
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s1) var(--s4); }
.course-line { display: inline-flex; align-items: center; gap: var(--s2); min-width: 0; }
.course { font-size: var(--fs-item); font-weight: var(--fw-label); overflow-wrap: anywhere; }
.source { margin: 0 0 var(--s2); }
.block { display: block; }
.inline { max-width: var(--w-form); margin: var(--s3) 0 0; }
.add-title { margin-top: var(--s5); font-size: var(--fs-item); }
</style>
