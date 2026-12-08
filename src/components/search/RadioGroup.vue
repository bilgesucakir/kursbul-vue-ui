<script setup lang="ts">
/** One choice out of a few (radio buttons). The empty value is "no preference". */
import { useId } from 'vue'
import type { Choice } from './CheckGroup.vue'

defineProps<{ legend: string; options: readonly Choice[]; modelValue: string; hint?: string }>()
defineEmits<{ 'update:modelValue': [value: string] }>()
const name = useId()
</script>

<template>
  <fieldset class="group">
    <legend>{{ legend }}</legend>
    <p v-if="hint" class="muted hint">{{ hint }}</p>
    <label v-for="o in options" :key="o.value" class="check pick">
      <input type="radio" :name="name" :value="o.value" :checked="modelValue === o.value" @change="$emit('update:modelValue', o.value)" />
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
