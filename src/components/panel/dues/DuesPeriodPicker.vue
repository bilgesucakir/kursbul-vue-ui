<script setup lang="ts">
/**
 * The period picker of the Aidat tab. It follows the billing period of the course (API doc 33 section 1): MONTHLY a month with
 * Önceki and Sonraki, YEARLY the start month of the twelve months, PER_TERM a start date with an optional term name, PER_SESSION a
 * lesson date, ONE_TIME no picker. The chosen period is said in words ("Aralık 2026"). The tab keeps the period in the address.
 */
import { computed, ref, useId, watch } from 'vue'
import FormField from '@/components/ui/FormField.vue'
import MonthSelect from './MonthSelect.vue'
import type { BillingPeriod } from '@/api/types'
import { t } from '@/i18n'
import { normalizePeriod, periodAllowed, periodWords, pickerKind, stepPeriod } from '@/panel/duesPeriod'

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
const kind = computed(() => pickerKind(props.billing))
const words = computed(() => periodWords(props.billing, props.period, props.label))
const previous = computed(() => (props.period ? stepPeriod(props.billing, props.period, -1) : null))
const next = computed(() => (props.period ? stepPeriod(props.billing, props.period, 1) : null))
const canPrevious = computed(() => previous.value !== null && periodAllowed(props.billing, previous.value, props.today))
const canNext = computed(() => next.value !== null && periodAllowed(props.billing, next.value, props.today))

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
function onMonth(value: string): void {
  problem.value = periodAllowed(props.billing, value, props.today) ? '' : t.dues.period.notAllowed
  if (!problem.value) go(normalizePeriod(props.billing, value))
}
function onDate(): void {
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

    <p v-if="kind === 'none'" class="muted" data-test="one-time">{{ t.dues.period.oneTimeHint }}</p>

    <template v-else-if="kind === 'month' || kind === 'year'">
      <div class="steps">
        <button type="button" class="btn secondary" :disabled="!canPrevious" data-test="previous" @click="go(previous)">{{ t.dues.period.previous }}</button>
        <MonthSelect
          :model-value="period ?? today"
          :today="today"
          :month-label="kind === 'year' ? t.dues.period.yearStart : t.dues.period.month"
          @update:model-value="onMonth"
        />
        <button type="button" class="btn secondary" :disabled="!canNext" data-test="next" @click="go(next)">{{ t.dues.period.next }}</button>
      </div>
      <p v-if="kind === 'year'" class="muted">{{ t.dues.period.yearStartHint }}</p>
    </template>

    <template v-else>
      <div class="date">
        <FormField :label="billing === 'PER_TERM' ? t.dues.period.termDate : t.dues.period.lessonDate" :error="problem" v-slot="f">
          <input
            :id="f.id"
            v-model="dateText"
            type="date"
            :aria-describedby="f.describedby"
            :aria-invalid="f.invalid"
            data-test="period-date"
            @change="onDate"
          />
        </FormField>
        <FormField v-if="billing === 'PER_TERM'" :label="t.dues.period.termLabel" optional :hint="t.dues.period.termLabelHint" v-slot="f">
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
    </template>

    <p v-if="problem && (kind === 'month' || kind === 'year')" class="problem" role="alert">{{ problem }}</p>
    <p v-if="kind !== 'none'" class="current" role="status" data-test="period-words">{{ words }}</p>
  </section>
</template>

<style scoped>
.picker { margin-bottom: var(--s4); }
.steps { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--s3) var(--s4); }
.date { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 var(--s4); max-width: var(--w-form); }
.current { margin: var(--s3) 0 0; font-size: var(--fs-item); font-weight: 600; }
.problem { margin: var(--s2) 0 0; color: var(--error); font-weight: 600; font-size: var(--fs-small); }
@media (max-width: 599px) {
  .date { grid-template-columns: minmax(0, 1fr); }
}
</style>
