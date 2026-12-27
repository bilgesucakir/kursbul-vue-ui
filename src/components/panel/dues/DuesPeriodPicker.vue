<script setup lang="ts">
/**
 * The date of a PER_TERM or PER_SESSION course on the Aidat tab (API doc 33 section 1): a start date with an optional term name, or a lesson date. The other
 * billing periods need no picker: each student shows their own months or years. The tab keeps the date in the address.
 */
import { computed, ref, useId, watch } from 'vue'
import DateField from '@/components/ui/DateField.vue'
import FormField from '@/components/ui/FormField.vue'
import type { BillingPeriod } from '@/api/types'
import { t } from '@/i18n'
import { normalizePeriod, periodAllowed, periodWords } from '@/panel/duesPeriod'

const props = defineProps<{
  billing: BillingPeriod
  /** The period start that is shown (a day); null for ONE_TIME. */
  period: string | null
  /** The name of a PER_TERM period. */
  label: string
  today: string
}>()
const emit = defineEmits<{ 'update:period': [value: string]; 'update:label': [value: string] }>()

const id = useId()
const words = computed(() => periodWords(props.billing, props.period, props.label))

const problem = ref('')
const dateText = ref(props.period ?? '')
watch(
  () => props.period,
  (p) => {
    dateText.value = p ?? ''
    problem.value = ''
  },
)

function go(value: string | null): void {
  if (value) emit('update:period', value)
}
function onDate(picked: string): void {
  dateText.value = picked
  const value = normalizePeriod(props.billing, dateText.value)
  if (!value) {
    problem.value = ''
    return
  }
  problem.value = periodAllowed(props.billing, value, props.today) ? '' : t.dues.period.notAllowed
  if (!problem.value) go(value)
}
</script>

<template>
  <section class="picker" :aria-labelledby="`${id}-title`" data-test="period-picker">
    <h3 :id="`${id}-title`" class="visually-hidden">{{ t.dues.period.label }}</h3>

    <div class="date">
      <FormField :label="billing === 'PER_TERM' ? t.dues.period.termDate : t.dues.period.lessonDate" :error="problem" width="date" v-slot="f">
        <DateField :model-value="dateText" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" data-test="period-date" @update:model-value="onDate" />
      </FormField>
      <FormField v-if="billing === 'PER_TERM'" :label="t.dues.period.termLabel" optional width="short" v-slot="f">
        <input
          :id="f.id"
          :value="label"
          type="text"
          maxlength="60"
          autocomplete="off"
          :aria-describedby="f.describedby"
          data-test="term-label"
          @input="emit('update:label', ($event.target as HTMLInputElement).value)"
        />
      </FormField>
    </div>

    <p class="current" role="status" data-test="period-words">{{ words }}</p>
  </section>
</template>

<style scoped>
.picker { min-width: 0; }
.date { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--s2) var(--s4); }
.date > :deep(.form-field) { margin-bottom: 0; }
.current { margin: var(--s3) 0 0; font-size: var(--fs-item); font-weight: var(--fw-label); }
</style>
