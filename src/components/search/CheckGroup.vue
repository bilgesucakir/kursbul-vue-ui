<script setup lang="ts">
/** A group of checkboxes (a list of choices where any number can be on). The legend names the group. */
export interface Choice {
  value: string
  label: string
}

const props = defineProps<{ legend: string; options: readonly Choice[]; modelValue: readonly string[] | undefined; hint?: string }>()
const emit = defineEmits<{ 'update:modelValue': [list: string[]] }>()

function toggle(value: string, on: boolean): void {
  const set = new Set(props.modelValue ?? [])
  if (on) set.add(value)
  else set.delete(value)
  // keep the order of the options
  emit('update:modelValue', props.options.map((o) => o.value).filter((v) => set.has(v)))
}
</script>

<template>
  <fieldset class="group">
    <legend>{{ legend }}</legend>
    <p v-if="hint" class="muted hint">{{ hint }}</p>
    <label v-for="o in options" :key="o.value" class="check pick">
      <input type="checkbox" :value="o.value" :checked="modelValue?.includes(o.value) ?? false" @change="toggle(o.value, ($event.target as HTMLInputElement).checked)" />
      <span>{{ o.label }}</span>
    </label>
  </fieldset>
</template>

<style scoped>
.group { border: 0; padding: 0; margin: 0 0 var(--s4); min-width: 0; }
.group legend { padding: 0; font-weight: 700; margin-bottom: var(--s1); }
.hint { margin: 0 0 var(--s1); }
.pick { align-items: center; min-height: var(--target); margin-bottom: 0; }
.pick input { margin-top: 0; }
</style>
