<script setup lang="ts">
/**
 * Label above, optional marker, hint or error under the field.
 * The control goes in the slot and takes the props the slot gives:
 *   <FormField label="Ad" v-slot="f"><input :id="f.id" :aria-describedby="f.describedby" :aria-invalid="f.invalid" /></FormField>
 * Works for input, select and textarea.
 */
import { computed, useId } from 'vue'
import { t } from '@/i18n'

const props = defineProps<{
  label: string
  optional?: boolean
  hint?: string
  error?: string | null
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
  <div class="form-field">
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
.form-field { margin-bottom: var(--s4); }
.form-field-label { display: block; font-weight: 600; margin-bottom: var(--s1); }
.form-field-optional { font-weight: 400; color: var(--muted); margin-inline-start: var(--s1); }
.form-field-hint, .form-field-error { margin: var(--s1) 0 0; font-size: var(--fs-small); }
.form-field-hint { color: var(--muted); }
.form-field-error { color: var(--error); font-weight: 600; }
</style>
