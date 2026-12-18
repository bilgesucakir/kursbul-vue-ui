<script setup lang="ts">
/**
 * Label above, optional marker, hint or error under the field.
 * The control goes in the slot and takes the props the slot gives:
 *   <FormField label="Ad" v-slot="f"><input :id="f.id" :aria-describedby="f.describedby" :aria-invalid="f.invalid" /></FormField>
 * Works for input, select and textarea.
 */
import { computed, useId } from 'vue'
import { t } from '@/i18n'

export type FieldWidth = 'num' | 'money' | 'time' | 'date' | 'range' | 'short' | 'normal' | 'full'

const props = defineProps<{
  label: string
  optional?: boolean
  hint?: string
  error?: string | null
  /** How wide the control is: as wide as what it holds (--w-field-* tokens). Default 'normal'. */
  width?: FieldWidth
}>()

const id = useId()
const hintId = `${id}-hint`
const errorId = `${id}-error`

const describedby = computed(() => {
  const ids: string[] = []
  if (props.hint) ids.push(hintId)
  if (props.error) ids.push(errorId)
  return ids.length ? ids.join(' ') : undefined
})
const invalid = computed<'true' | undefined>(() => (props.error ? 'true' : undefined))
</script>

<template>
  <div :class="['form-field', `w-${width ?? 'normal'}`]">
    <label :for="id" class="form-field-label">
      {{ label }}
      <span v-if="optional" class="form-field-optional">{{ t.ui.optional }}</span>
    </label>
    <slot :id="id" :describedby="describedby" :invalid="invalid" />
    <p v-if="hint" :id="hintId" class="form-field-hint">{{ hint }}</p>
    <p v-if="error" :id="errorId" class="form-field-error">{{ error }}</p>
  </div>
</template>

<style scoped>
.form-field { margin-bottom: var(--s4); --fw: var(--w-field); }
.form-field.w-num { --fw: var(--w-field-num); }
.form-field.w-money { --fw: var(--w-field-money); }
.form-field.w-time { --fw: var(--w-field-time); }
.form-field.w-date { --fw: var(--w-field-date); }
/* a date range button: the field keeps the full width of the button, so "Tarih aralığı seçin" is never cut when the field sits in a row of filters */
.form-field.w-range { --fw: var(--w-field-range); min-width: min(100%, var(--w-field-range)); }
.form-field.w-short { --fw: var(--w-field-short); }
.form-field.w-full { --fw: 100%; }
/* The slotted control: not wider than its column, and as wide as the chosen size */
.form-field :slotted(input:not([type='checkbox']):not([type='radio'])), .form-field :slotted(select) { width: var(--fw); max-width: 100%; }
.form-field-label { display: block; font-weight: var(--fw-label); margin-bottom: var(--s1); }
.form-field-optional { font-weight: var(--fw-regular); color: var(--muted); margin-inline-start: var(--s1); }
.form-field-hint, .form-field-error { margin: var(--s1) 0 0; font-size: var(--fs-small); }
.form-field-hint { color: var(--muted); }
/* A validation error: a little air above, small type */
.form-field-error { color: var(--error); font-weight: var(--fw-label); margin-top: var(--s2); }
</style>
