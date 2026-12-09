<script setup lang="ts">
/** A group of choices where any number can be on, shown as chips (a checkbox inside each chip). The legend names the group. */
export interface Choice {
  value: string
  label: string
  /** The full name, when the chip shows a short one (Pt for Pazartesi). */
  title?: string
}

const props = defineProps<{ legend: string; options: readonly Choice[]; modelValue: readonly string[] | undefined; compact?: boolean }>()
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
    <div :class="['chips', { compact }]">
      <label v-for="o in options" :key="o.value" class="chip" :title="o.title">
        <input type="checkbox" :value="o.value" :aria-label="o.title" :checked="modelValue?.includes(o.value) ?? false" @change="toggle(o.value, ($event.target as HTMLInputElement).checked)" />
        <span>{{ o.label }}</span>
      </label>
    </div>
  </fieldset>
</template>

<style scoped>
.group { border: 0; padding: 0; margin: 0; min-width: 0; }
.group legend { padding: 0; font-weight: var(--fw-label); margin-bottom: var(--s2); }
.chip { position: relative; }
/* Seven day chips in one row, whatever the width */
.compact { flex-wrap: nowrap; gap: var(--s1); }
.compact .chip { flex: 1 1 0; min-width: 0; padding: 0; justify-content: center; }
</style>
