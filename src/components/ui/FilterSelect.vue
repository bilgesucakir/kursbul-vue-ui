<script setup lang="ts">
/**
 * Pattern "Filter group" for one select: the closed line shows the name and the current choice, it opens to the select. The first option
 * (value '') is the "all" choice. Changing the select emits `change` with the new value, the page decides what to do with it.
 * `plain`: a labelled select with no folding group (the kurum panel: its filters are listed side by side, owner 2026-12-18).
 * Used by: the admin lists (group), the kurum panel (plain).
 */
import { computed, useId } from 'vue'
import FilterGroup from '@/components/ui/FilterGroup.vue'

export interface FilterOption {
  value: string
  label: string
}

defineOptions({ inheritAttrs: false })
const props = defineProps<{ name: string; value: string; options: FilterOption[]; allLabel: string; id?: string; plain?: boolean }>()
const emit = defineEmits<{ change: [value: string] }>()
const auto = useId()
const selectId = computed(() => props.id ?? auto)
const summary = computed(() => (props.value ? (props.options.find((o) => o.value === props.value)?.label ?? '') : ''))
</script>

<template>
  <div v-if="plain" class="field fs-plain">
    <label :for="selectId">{{ name }}</label>
    <select :id="selectId" v-bind="$attrs" class="fs-select" :value="value" @change="emit('change', ($event.target as HTMLSelectElement).value)">
      <option value="">{{ allLabel }}</option>
      <option v-for="o in options" :key="o.value" :value="o.value">{{ o.label }}</option>
    </select>
  </div>
  <FilterGroup v-else :name="name" :value="summary" :open="!!value">
    <label class="visually-hidden" :for="selectId">{{ name }}</label>
    <select :id="selectId" v-bind="$attrs" class="fs-select" :value="value" @change="emit('change', ($event.target as HTMLSelectElement).value)">
      <option value="">{{ allLabel }}</option>
      <option v-for="o in options" :key="o.value" :value="o.value">{{ o.label }}</option>
    </select>
  </FilterGroup>
</template>

<style scoped>
.fs-select { width: 100%; }
.fs-plain { margin: 0; }
</style>
