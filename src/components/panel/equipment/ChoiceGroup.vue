<script setup lang="ts">
/**
 * A group of radio buttons with a legend, a hint under each choice and an error under the group. Nothing is chosen until the person
 * chooses (the parent starts with an empty value). Each choice is at least 44px tall. `hideLegend` keeps the legend for screen readers
 * only (a row of Ekle / Atla in a table); `inline` puts the choices side by side.
 */
import { computed, useId } from 'vue'

export interface Choice {
  value: string
  label: string
  hint?: string
}

const props = defineProps<{
  legend: string
  options: Choice[]
  modelValue: string
  error?: string | null
  hideLegend?: boolean
  inline?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const id = useId()
/** Short choices (no sentence under them) are chips; a choice with a hint stays a radio row. */
const chips = computed(() => !props.options.some((o) => o.hint))
</script>

<template>
  <fieldset class="choice" :aria-describedby="error ? `${id}-error` : undefined">
    <legend :class="{ 'visually-hidden': hideLegend }">{{ legend }}</legend>
    <div :class="chips ? 'chips' : ['options', { inline }]">
      <label v-for="o in options" :key="o.value" :class="chips ? 'chip' : 'option'">
        <input
          type="radio"
          :name="id"
          :value="o.value"
          :checked="modelValue === o.value"
          :aria-invalid="error ? 'true' : undefined"
          @change="emit('update:modelValue', o.value)"
        />
        <span v-if="chips">{{ o.label }}</span>
        <span v-else class="text">
          <span class="label">{{ o.label }}</span>
          <span v-if="o.hint" class="hint">{{ o.hint }}</span>
        </span>
      </label>
    </div>
    <p v-if="error" :id="`${id}-error`" class="error">{{ error }}</p>
  </fieldset>
</template>

<style scoped>
.choice { border: 0; margin: 0 0 var(--s4); padding: 0; min-width: 0; }
legend { padding: 0; font-weight: var(--fw-label); margin-bottom: var(--s2); }
.chips { margin-bottom: var(--s1); }
.options { display: grid; gap: var(--s1); }
.options.inline { display: flex; flex-wrap: wrap; gap: var(--s1) var(--s4); }
.option { display: flex; align-items: flex-start; gap: var(--s2); min-height: var(--target); padding: var(--s2) 0; cursor: pointer; }
.option input { margin-top: var(--s1); flex: none; }
.text { display: grid; gap: var(--s1); }
.label { font-weight: var(--fw-label); }
.hint { color: var(--muted); font-size: var(--fs-small); }
.error { margin: var(--s2) 0 0; color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); }
</style>
