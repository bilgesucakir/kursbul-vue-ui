<script setup lang="ts">
/** The weekly schedule: one row per lesson (day, start, end), 1 to 21 rows (API doc 16). */
import FormField from '@/components/ui/FormField.vue'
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
  <p class="muted">{{ t.courses.slotsIntro }}</p>
  <p v-if="errors.slots" class="field-error" role="alert">{{ errors.slots }}</p>
  <fieldset v-for="(s, i) in form.slots" :key="s.key" class="slot">
    <legend>{{ t.courses.slot(i + 1) }}</legend>
    <div class="slot-grid">
      <FormField :label="t.courses.day" v-slot="f">
        <select :id="f.id" v-model="s.day">
          <option v-for="d in WEEK_DAYS" :key="d" :value="String(d)">{{ t.courses.days[d - 1] }}</option>
        </select>
      </FormField>
      <FormField :label="t.courses.start" v-slot="f">
        <input :id="f.id" v-model="s.start" type="time" :aria-invalid="errors[`slot.${i}`] ? 'true' : undefined" />
      </FormField>
      <FormField :label="t.courses.end" :error="errors[`slot.${i}`]" v-slot="f">
        <input
          :id="f.id"
          v-model="s.end"
          type="time"
          :aria-describedby="f.describedby"
          :aria-invalid="f.invalid"
        />
      </FormField>
    </div>
    <button type="button" class="btn quiet small" :disabled="form.slots.length <= 1" @click="remove(i)">
      {{ t.courses.removeSlot(i + 1) }}
    </button>
  </fieldset>
  <button type="button" class="btn secondary" :disabled="form.slots.length >= LIMITS.slots" @click="add">{{ t.courses.addSlot }}</button>
</template>

<style scoped>
.slot { border: 1px solid var(--line); border-radius: var(--radius); padding: var(--s3) var(--s4); margin: 0 0 var(--s3); min-width: 0; }
.slot legend { font-weight: 600; padding-inline: var(--s1); }
.slot-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0 var(--s4); }
.field-error { color: var(--error); font-weight: 600; font-size: var(--fs-small); margin: 0 0 var(--s3); }
@media (max-width: 599px) { .slot-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } .slot-grid > :first-child { grid-column: 1 / -1; } }
</style>
