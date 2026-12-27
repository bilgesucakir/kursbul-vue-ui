<script setup lang="ts">
/**
 * What the payments on the Aidat tab are for (API doc 33 section 1): the first and last month of a term (PER_TERM), or a lesson date (PER_SESSION). The other
 * billing periods need no picker: each student shows their own months or years. The tab keeps the choice in the address.
 */
import { computed, ref, useId, watch } from 'vue'
import DateField from '@/components/ui/DateField.vue'
import FormField from '@/components/ui/FormField.vue'
import type { BillingPeriod } from '@/api/types'
import { formatMonth } from '@/format'
import { t } from '@/i18n'
import { endMonths, movedEnd, periodAllowed, startMonths } from '@/panel/duesPeriod'

const props = defineProps<{
  billing: BillingPeriod
  /** The first day of the term, or the lesson date. */
  period: string
  /** The last day of the term; null for a lesson. */
  end: string | null
  today: string
}>()
const emit = defineEmits<{ change: [period: string, end: string | null] }>()

const id = useId()
const starts = computed(() => startMonths(props.period, props.today))
const ends = computed(() => endMonths(props.period))
const picked = (e: Event) => (e.target as HTMLSelectElement).value
const onStart = (start: string) => emit('change', start, movedEnd(props.period, props.end ?? '', start))

const problem = ref('')
const dateText = ref(props.period)
watch(
  () => props.period,
  (p) => {
    dateText.value = p
    problem.value = ''
  },
)
function onDate(value: string): void {
  dateText.value = value
  problem.value = !value || periodAllowed(props.billing, value, props.today) ? '' : t.dues.period.notAllowed
  if (value && !problem.value) emit('change', value, null)
}
</script>

<template>
  <section class="picker" :aria-labelledby="`${id}-title`" data-test="period-picker">
    <h3 :id="`${id}-title`" class="visually-hidden">{{ t.dues.period.label }}</h3>
    <template v-if="billing === 'PER_TERM'">
      <FormField :label="t.dues.period.termStart" width="date" v-slot="f">
        <select :id="f.id" :value="period" data-test="term-start" @change="onStart(picked($event))">
          <option v-for="m in starts" :key="m" :value="m">{{ formatMonth(m) }}</option>
        </select>
      </FormField>
      <FormField :label="t.dues.period.termEnd" width="date" v-slot="f">
        <select :id="f.id" :value="end" data-test="term-end" @change="emit('change', period, picked($event))">
          <option v-for="m in ends" :key="m" :value="m">{{ formatMonth(m) }}</option>
        </select>
      </FormField>
    </template>
    <FormField v-else :label="t.dues.period.lessonDate" :error="problem" width="date" v-slot="f">
      <DateField :model-value="dateText" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" data-test="period-date" @update:model-value="onDate" />
    </FormField>
  </section>
</template>

<style scoped>
.picker { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--s2) var(--s4); min-width: 0; }
.picker > :deep(.form-field) { margin-bottom: 0; }
</style>
