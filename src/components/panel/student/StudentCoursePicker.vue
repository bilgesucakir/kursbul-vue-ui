<script setup lang="ts">
/**
 * The optional courses of a new student (API doc 30): tick a course, set its start date, and for a course with an active
 * İndirim the tick "İndirimli fiyat bu öğrenciye kalsın" (unticked by default). At most 20 courses.
 */
import DateField from '@/components/ui/DateField.vue'
import FormField from '@/components/ui/FormField.vue'
import { formatLira } from '@/format'
import { t } from '@/i18n'
import { STUDENT_LIMITS } from '@/panel/studentForm'
import type { CourseChoice } from '@/panel/studentForm'
import type { CourseSummary } from '@/api/types'

defineProps<{
  courses: CourseSummary[]
  state: 'loading' | 'ready' | 'error'
  /** Messages by course id (a start date that does not fit), and a message for the whole group (an API code). */
  errors: Record<string, string>
  groupError?: string | null
  disabled?: boolean
}>()
const choices = defineModel<CourseChoice[]>({ required: true })

const find = (id: string) => choices.value.find((c) => c.courseId === id)

function toggle(id: string, on: boolean): void {
  if (on) {
    if (!find(id) && choices.value.length < STUDENT_LIMITS.courses) choices.value = [...choices.value, { courseId: id, startDate: '', keepDiscountedPrice: false }]
  } else {
    choices.value = choices.value.filter((c) => c.courseId !== id)
  }
}

function set(id: string, patch: Partial<CourseChoice>): void {
  choices.value = choices.value.map((c) => (c.courseId === id ? { ...c, ...patch } : c))
}

const full = () => choices.value.length >= STUDENT_LIMITS.courses
const price = (c: CourseSummary): string => (c.discountedPriceAmount !== null ? formatLira(c.discountedPriceAmount) : '')
</script>

<template>
  <fieldset class="courses surface" :disabled="disabled">
    <legend>{{ t.students.form.courses }}</legend>
    <p v-if="state === 'loading'" class="muted">{{ t.students.form.coursesLoading }}</p>
    <p v-else-if="state === 'error'" class="muted">{{ t.students.form.coursesFailed }}</p>
    <p v-else-if="courses.length === 0" class="muted">{{ t.students.form.noCourses }}</p>
    <template v-else>
      <div class="chips">
        <label v-for="c in courses" :key="c.id" class="chip">
          <input type="checkbox" :checked="!!find(c.id)" :disabled="!find(c.id) && full()" @change="toggle(c.id, ($event.target as HTMLInputElement).checked)" />
          <span>{{ c.name }}</span>
          <span v-if="c.hasActiveDiscount" class="discount">{{ t.students.form.discounted }}</span>
        </label>
      </div>
      <ul class="details">
        <li v-for="c in courses.filter((x) => find(x.id))" :key="c.id">
          <h3>{{ c.name }}</h3>
          <FormField :label="t.students.form.startDate" optional :hint="t.students.form.startDateHint" :error="errors[c.id]" width="date" v-slot="f">
            <DateField
              :id="f.id"
              :model-value="find(c.id)!.startDate"
              :invalid="!!f.invalid"
              :describedby="f.describedby"
              @update:model-value="set(c.id, { startDate: $event })"
            />
          </FormField>
          <label v-if="c.hasActiveDiscount" class="check">
            <input type="checkbox" :checked="find(c.id)!.keepDiscountedPrice" @change="set(c.id, { keepDiscountedPrice: ($event.target as HTMLInputElement).checked })" />
            <span>
              {{ t.students.form.keepDiscount }}
              <span class="muted block">{{ t.students.form.keepDiscountHint(price(c)) }}</span>
            </span>
          </label>
        </li>
      </ul>
    </template>
    <p v-if="groupError" class="field-error" role="alert">{{ groupError }}</p>
  </fieldset>
</template>

<style scoped>
.courses { border: 0; margin: 0 0 var(--s4); min-width: 0; }
.courses legend { font-size: var(--fs-section); font-weight: var(--fw-strong); padding: 0; margin-bottom: var(--s3); float: left; width: 100%; }
.courses legend + * { clear: both; }
.details { list-style: none; margin: var(--s4) 0 0; padding: 0; display: grid; gap: var(--s3); }
.details > li { background: var(--inset-bg); border-radius: var(--card-radius); padding: var(--s4); }
.details h3 { font-size: var(--fs-base); margin: 0 0 var(--s2); }
.details :deep(.form-field) { margin-bottom: var(--s3); }
.details .check { margin-bottom: 0; }
.discount { font-weight: var(--fw-label); font-size: var(--fs-small); }
.block { display: block; }
.field-error { color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); margin: var(--s2) 0 0; }
</style>
