<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { t } from '@/i18n'

/**
 * Birth date as three dropdowns in Turkish order (gün / ay / yıl). The browser's own date box follows the
 * browser language (often mm/dd/yyyy), so it is not used. The model is "YYYY-MM-DD", or "" until a real
 * date is picked (31 Şubat stays ""). Years start at 18 years ago: accounts are for adults (checked by the API too).
 */
const model = defineModel<string>({ required: true })
const props = withDefaults(defineProps<{ describedBy?: string; minAge?: number; maxAge?: number; label?: string; hint?: string; invalid?: boolean }>(), {
  invalid: false,
  describedBy: undefined,
  minAge: 18,
  maxAge: 100,
  label: undefined,
  hint: undefined,
})

const thisYear = new Date().getFullYear()
const years = Array.from({ length: props.maxAge - props.minAge + 1 }, (_, i) => thisYear - props.minAge - i)
const days = Array.from({ length: 31 }, (_, i) => i + 1)

const [y0, m0, d0] = model.value ? model.value.split('-').map(Number) : []
const day = ref<number | ''>(d0 ?? '')
const month = ref<number | ''>(m0 ?? '')
const year = ref<number | ''>(y0 ?? '')

const value = computed(() => {
  if (day.value === '' || month.value === '' || year.value === '') return ''
  const date = new Date(year.value, month.value - 1, day.value)
  if (date.getMonth() !== month.value - 1) return '' // e.g. 31 Şubat
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${year.value}-${pad(month.value)}-${pad(day.value)}`
})
const invalidDay = computed(() => day.value !== '' && month.value !== '' && year.value !== '' && value.value === '')

watch(value, (v) => (model.value = v))
</script>

<template>
  <fieldset class="field date-select" :aria-describedby="describedBy">
    <legend>{{ label ?? t.common.birthDate }}</legend>
    <div class="pair row">
      <select v-model="day" class="w-day" :aria-label="t.date.day" autocomplete="bday-day" required :aria-invalid="invalidDay || invalid || undefined">
        <option value="" disabled>{{ t.date.day }}</option>
        <option v-for="d in days" :key="d" :value="d">{{ d }}</option>
      </select>
      <select v-model="month" class="w-month" :aria-label="t.date.month" autocomplete="bday-month" required :aria-invalid="invalid || undefined">
        <option value="" disabled>{{ t.date.month }}</option>
        <option v-for="(name, i) in t.date.months" :key="name" :value="i + 1">{{ name }}</option>
      </select>
      <select v-model="year" class="w-year" :aria-label="t.date.year" autocomplete="bday-year" required :aria-invalid="invalid || undefined">
        <option value="" disabled>{{ t.date.year }}</option>
        <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
      </select>
    </div>
    <p v-if="hint" class="hint-text">{{ hint }}</p>
    <p v-if="invalidDay" class="hint field-error" role="alert">{{ t.date.invalid }}</p>
    <slot />
  </fieldset>
</template>

<style scoped>
.date-select { border: 0; padding: 0; margin: 0 0 var(--s4); min-width: 0; }
.date-select legend { font-weight: var(--fw-label); margin-bottom: var(--s1); padding: 0; }
.hint-text { margin: var(--s1) 0 0; font-size: var(--fs-small); color: var(--muted); }
/* Day and year are short, the month name needs more room; on a phone they share the line */
.row { flex-wrap: nowrap; }
.w-day { flex: 0 1 var(--w-field-num); min-width: 0; }
.w-month { flex: 1 1 var(--w-field-short); min-width: 0; max-width: var(--w-field-short); }
.w-year { flex: 0 1 var(--w-field-money); min-width: 0; }
</style>
