<script setup lang="ts">
/** The weekly schedule: one row per lesson (day, start, end), 1 to 21 rows (API doc 16). */
import AppIcon from '@/components/ui/AppIcon.vue'
import FormField from '@/components/ui/FormField.vue'
import TimeField from '@/components/ui/TimeField.vue'
import { t } from '@/i18n'
import { emptySlot, LIMITS, WEEK_DAYS } from '@/panel/courseForm'
import type { CourseErrors, CourseForm } from '@/panel/courseForm'

const props = defineProps<{ form: CourseForm; errors: CourseErrors }>()

function add(): void {
  const last = props.form.slots[props.form.slots.length - 1]
  const row = emptySlot()
  // A new row starts on the next day of the last one: the usual case is "Monday, Wednesday, Friday".
  if (last) row.day = String((Number(last.day) % 7) + 1)
  props.form.slots.push(row)
}
function remove(i: number): void {
  props.form.slots.splice(i, 1)
}
</script>

<template>
  <p v-if="errors.slots" class="field-error" role="alert">{{ errors.slots }}</p>
  <fieldset v-for="(s, i) in form.slots" :key="s.key" class="slot">
    <legend>{{ t.courses.slot(i + 1) }}</legend>
    <div class="field-row slot-grid">
      <FormField :label="t.courses.day" width="short" v-slot="f">
        <select :id="f.id" v-model="s.day">
          <option v-for="d in WEEK_DAYS" :key="d" :value="String(d)">{{ t.courses.days[d - 1] }}</option>
        </select>
      </FormField>
      <FormField :label="t.courses.start" width="time" v-slot="f">
        <TimeField v-model="s.start" :id="f.id" :invalid="!!errors[`slot.${i}`]" />
      </FormField>
      <FormField :label="t.courses.end" :error="errors[`slot.${i}`]" width="time" v-slot="f">
        <TimeField v-model="s.end" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" />
      </FormField>
      <!-- on the lesson row, after Bitiş (owner 2026-12-24) -->
      <button type="button" class="btn quiet rm" :disabled="form.slots.length <= 1" @click="remove(i)">
        <AppIcon name="x-circle" />{{ t.courses.removeSlot(i + 1) }}
      </button>
    </div>
  </fieldset>
  <button type="button" class="btn secondary add-slot" :disabled="form.slots.length >= LIMITS.slots" @click="add"><AppIcon name="plus" />{{ t.courses.addSlot }}</button>
</template>

<style scoped>
/* no tinted box: filled fields would disappear on it; space separates the lessons */
.slot { border: 0; padding: 0; margin: 0 0 var(--s5); min-width: 0; }
/* owner 2026-12-24: Ders ekle sits close under the last lesson, with the space below it before the next field */
.slot:last-of-type { margin-bottom: var(--s3); }
.add-slot { margin-bottom: var(--s5); }
.slot legend { font-weight: var(--fw-label); padding: 0; float: left; width: 100%; margin-bottom: var(--s2); }
.rm, .rm:hover:not(:disabled) { color: var(--error); } /* removing a lesson is red, as on Android (owner 2026-12-24) */
.slot legend + * { clear: both; }
.slot-grid { margin-bottom: var(--s2); }
.field-error { color: var(--d3-saved); font-weight: var(--fw-label); font-size: var(--fs-small); margin: 0 0 var(--s3); }
</style>
