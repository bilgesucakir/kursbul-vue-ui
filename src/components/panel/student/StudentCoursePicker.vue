<script setup lang="ts">
/**
 * The optional courses of a new student (API doc 30): tick a course, set its start date, and for a course with an active
 * İndirim the tick "İndirimli fiyat bu öğrenciye kalsın" (unticked by default). At most 20 courses.
 */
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
  <fieldset class="courses" :disabled="disabled">
    <legend>{{ t.students.form.courses }}</legend>
    <p class="muted hint">{{ t.students.form.coursesHint }}</p>
    <p v-if="state === 'loading'" class="muted">{{ t.students.form.coursesLoading }}</p>
    <p v-else-if="state === 'error'" class="muted">{{ t.students.form.coursesFailed }}</p>
    <p v-else-if="courses.length === 0" class="muted">{{ t.students.form.noCourses }}</p>
    <ul v-else class="list">
      <li v-for="c in courses" :key="c.id">
        <label class="check">
          <input type="checkbox" :checked="!!find(c.id)" :disabled="!find(c.id) && full()" @change="toggle(c.id, ($event.target as HTMLInputElement).checked)" />
          <span>
            {{ c.name }}
            <span v-if="c.hasActiveDiscount" class="discount">{{ t.students.form.discounted }}</span>
          </span>
        </label>
        <div v-if="find(c.id)" class="detail">
          <FormField :label="t.students.form.startDate" optional :hint="t.students.form.startDateHint" :error="errors[c.id]" v-slot="f">
            <input
              :id="f.id"
              type="date"
              :value="find(c.id)!.startDate"
              :aria-describedby="f.describedby"
              :aria-invalid="f.invalid"
              @input="set(c.id, { startDate: ($event.target as HTMLInputElement).value })"
            />
          </FormField>
          <label v-if="c.hasActiveDiscount" class="check">
            <input type="checkbox" :checked="find(c.id)!.keepDiscountedPrice" @change="set(c.id, { keepDiscountedPrice: ($event.target as HTMLInputElement).checked })" />
            <span>
              {{ t.students.form.keepDiscount }}
              <span class="muted block">{{ t.students.form.keepDiscountHint(price(c)) }}</span>
            </span>
          </label>
        </div>
      </li>
    </ul>
    <p v-if="groupError" class="field-error" role="alert">{{ groupError }}</p>
  </fieldset>
</template>

<style scoped>
.courses { border: 0; padding: 0; margin: 0 0 var(--s5); min-width: 0; }
.courses legend { font-size: var(--fs-section); font-weight: 700; padding: 0; margin-bottom: var(--s2); }
.hint { margin: 0 0 var(--s3); }
.list { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
.list > li { padding: var(--s2) 0; border-bottom: 1px solid var(--line); }
.list .check { margin-bottom: 0; min-height: var(--target); align-items: center; }
.detail { margin: var(--s2) 0 var(--s2) var(--s5); max-width: var(--w-form); }
.discount { margin-inline-start: var(--s2); font-weight: 600; }
.block { display: block; }
.field-error { color: var(--error); font-weight: 600; font-size: var(--fs-small); margin: var(--s2) 0 0; }
</style>
