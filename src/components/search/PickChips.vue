<script setup lang="ts">
/**
 * Chips that look like a multi-select but give the API one value: exactly one chip pressed means that value; none or all pressed
 * means no filter (the model is ''). The pressed chips are kept here, so "all pressed" still looks pressed while the filter is off.
 * The model changing from outside (back button, "Temizle") resets the chips.
 */
import { ref, watch } from 'vue'
import type { Choice } from './CheckGroup.vue'

const props = defineProps<{ legend: string; options: readonly Choice[]; modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const picked = ref<string[]>(props.modelValue ? [props.modelValue] : [])

watch(
  () => props.modelValue,
  (v) => {
    if (v) picked.value = [v]
    else if (picked.value.length === 1) picked.value = []
  },
)

function toggle(value: string): void {
  const set = new Set(picked.value)
  if (set.has(value)) set.delete(value)
  else set.add(value)
  picked.value = props.options.map((o) => o.value).filter((v) => set.has(v))
  emit('update:modelValue', picked.value.length === 1 ? (picked.value[0] ?? '') : '')
}
</script>

<template>
  <fieldset class="group">
    <legend>{{ legend }}</legend>
    <div class="chips">
      <button v-for="o in options" :key="o.value" type="button" class="chip" :aria-pressed="picked.includes(o.value)" @click="toggle(o.value)">{{ o.label }}</button>
      <slot />
    </div>
  </fieldset>
</template>

<style scoped>
.group { border: 0; padding: 0; margin: 0; min-width: 0; }
.group legend { padding: 0; font-weight: var(--fw-label); margin-bottom: var(--s2); }
</style>
