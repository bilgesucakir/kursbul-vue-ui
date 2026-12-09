<script setup lang="ts">
/** One choice out of a few, shown as chips (a radio button inside each chip). The empty value is "no preference". */
import { useId } from 'vue'
import type { Choice } from './CheckGroup.vue'

defineProps<{ legend: string; options: readonly Choice[]; modelValue: string }>()
defineEmits<{ 'update:modelValue': [value: string] }>()
const name = useId()
</script>

<template>
  <fieldset class="group">
    <legend>{{ legend }}</legend>
    <div class="chips">
      <label v-for="o in options" :key="o.value" class="chip">
        <input type="radio" :name="name" :value="o.value" :checked="modelValue === o.value" @change="$emit('update:modelValue', o.value)" />
        <span>{{ o.label }}</span>
      </label>
    </div>
  </fieldset>
</template>

<style scoped>
.group { border: 0; padding: 0; margin: 0; min-width: 0; }
.group legend { padding: 0; font-weight: var(--fw-label); margin-bottom: var(--s2); }
.chip { position: relative; }
</style>
