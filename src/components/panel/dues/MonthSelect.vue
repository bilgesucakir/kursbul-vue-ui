<script setup lang="ts">
/**
 * A month and a year in two selects ("Aralık", "2026"). The value is the first day of the month, "yyyy-MM-dd". The years run from
 * six years back to two years ahead (the API takes at most 24 months ahead); the year of the current value is always in the list.
 */
import { computed, useId } from 'vue'
import { lang, t } from '@/i18n'
import { fromParts, monthParts } from '@/panel/duesPeriod'

const props = defineProps<{ modelValue: string; today: string; monthLabel?: string; yearLabel?: string; disabled?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const id = useId()
const parts = computed(() => monthParts(props.modelValue) ?? monthParts(props.today)!)
const names = computed(() => {
  const f = new Intl.DateTimeFormat(lang.value === 'en' ? 'en-GB' : 'tr-TR', { month: 'long', timeZone: 'UTC' })
  return Array.from({ length: 12 }, (_, i) => f.format(new Date(Date.UTC(2026, i, 1))))
})
const years = computed(() => {
  const now = monthParts(props.today)!.year
  const list = new Set<number>()
  for (let y = Math.max(2000, now - 6); y <= now + 2; y++) list.add(y)
  list.add(parts.value.year)
  return [...list].sort((a, b) => a - b)
})

function setMonth(e: Event): void {
  emit('update:modelValue', fromParts(parts.value.year, Number((e.target as HTMLSelectElement).value)))
}
function setYear(e: Event): void {
  emit('update:modelValue', fromParts(Number((e.target as HTMLSelectElement).value), parts.value.month))
}
</script>

<template>
  <div class="month-select">
    <div class="part">
      <label :for="`${id}-m`">{{ monthLabel ?? t.dues.period.month }}</label>
      <select :id="`${id}-m`" :value="parts.month" :disabled="disabled" data-test="month" @change="setMonth">
        <option v-for="(name, i) in names" :key="i" :value="i + 1">{{ name }}</option>
      </select>
    </div>
    <div class="part">
      <label :for="`${id}-y`">{{ yearLabel ?? t.dues.period.year }}</label>
      <select :id="`${id}-y`" :value="parts.year" :disabled="disabled" data-test="year" @change="setYear">
        <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
      </select>
    </div>
  </div>
</template>

<style scoped>
.month-select { display: flex; flex-wrap: wrap; gap: var(--s2) var(--s3); }
.part label { display: block; font-weight: var(--fw-label); margin-bottom: var(--s1); }
.part select { width: auto; min-width: var(--w-field-num); }
</style>
