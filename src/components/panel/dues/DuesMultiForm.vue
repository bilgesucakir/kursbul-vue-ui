<script setup lang="ts">
/**
 * Several periods for one student in one go (for example three months paid together), API doc 33 section 6: up to 36 periods,
 * one record per period, all or nothing. MONTHLY and YEARLY add a run of consecutive periods ("Art arda ekle"); every billing
 * period can add a single period; each chosen period can be taken out again. The amount follows the student's own price unless
 * "Farklı tutar gir" is used (then it is the same for every period).
 */
import { computed, ref } from 'vue'
import FormField from '@/components/ui/FormField.vue'
import DuesFields from './DuesFields.vue'
import MonthSelect from './MonthSelect.vue'
import type { BillingPeriod } from '@/api/types'
import { t } from '@/i18n'
import { buildPeriods, addPeriod, mergePeriods, MAX_PERIODS, normalizePeriod, periodAllowed, periodWords, pickerKind } from '@/panel/duesPeriod'
import { useDuesFields } from '@/panel/useDuesFields'
import type { DuesFieldValues } from '@/panel/useDuesFields'

const props = defineProps<{
  billing: BillingPeriod
  studentName: string
  prefill: number | null
  /** The period to start from (the one on screen, or the student's own first period). */
  firstPeriod: string
  today: string
  busy: boolean
  error?: string
}>()
const emit = defineEmits<{ save: [values: DuesFieldValues & { periods: string[] }]; cancel: [] }>()

const fields = useDuesFields({ prefill: () => props.prefill })
const run = computed(() => props.billing === 'MONTHLY' || props.billing === 'YEARLY')
const isMonth = computed(() => pickerKind(props.billing) === 'month' || pickerKind(props.billing) === 'year')
const periods = ref<string[]>([])
const first = ref(normalizePeriod(props.billing, props.firstPeriod) ?? props.today)
const count = ref(3)
const oneDate = ref('')
const message = ref('')

const words = (p: string) => periodWords(props.billing, p)

function note(r: { full: boolean }): void {
  message.value = r.full ? t.dues.multi.full : ''
}
function addRun(): void {
  const wanted = buildPeriods(props.billing, first.value, Number(count.value) || 0).filter((p) => periodAllowed(props.billing, p, props.today))
  const r = mergePeriods(props.billing, periods.value, wanted)
  periods.value = r.list
  note(r)
}
function addOne(): void {
  const value = isMonth.value ? first.value : oneDate.value
  const key = normalizePeriod(props.billing, value)
  if (!key) return
  if (!periodAllowed(props.billing, key, props.today)) {
    message.value = t.dues.multi.notAllowed
    return
  }
  const r = addPeriod(props.billing, periods.value, key)
  periods.value = r.list
  note(r)
}
function remove(p: string): void {
  periods.value = periods.value.filter((x) => x !== p)
  message.value = ''
}

function submit(): void {
  if (props.busy) return
  const values = fields.validate()
  if (periods.value.length === 0) {
    message.value = t.dues.multi.needOne
    return
  }
  if (values) emit('save', { ...values, periods: periods.value })
}
</script>

<template>
  <form class="multi" novalidate data-test="multi-form" @submit.prevent="submit">
    <h3>{{ t.dues.multi.title(studentName) }}</h3>
    <p class="muted">{{ t.dues.multi.intro }}</p>
    <p v-if="error" class="alert error" role="alert" data-test="multi-error">{{ error }}</p>

    <div class="adder">
      <template v-if="isMonth">
        <MonthSelect v-model="first" :today="today" :month-label="billing === 'YEARLY' ? t.dues.period.yearStart : t.dues.multi.first" />
      </template>
      <FormField v-else :label="t.dues.multi.pickDate" v-slot="f">
        <input :id="f.id" v-model="oneDate" type="date" data-test="multi-date" />
      </FormField>
      <FormField v-if="run" :label="t.dues.multi.count" v-slot="f">
        <input :id="f.id" v-model.number="count" type="number" min="1" :max="MAX_PERIODS" inputmode="numeric" data-test="multi-count" />
      </FormField>
      <div class="btn-row">
        <button v-if="run" type="button" class="btn secondary" data-test="add-run" @click="addRun">{{ t.dues.multi.addRun }}</button>
        <button type="button" class="btn secondary" data-test="add-one" @click="addOne">{{ t.dues.multi.addOne }}</button>
      </div>
    </div>
    <p v-if="message" class="problem" role="alert" data-test="multi-message">{{ message }}</p>

    <h4>{{ t.dues.multi.periods }}</h4>
    <p v-if="periods.length === 0" class="muted" data-test="multi-none">{{ t.dues.multi.none }}</p>
    <template v-else>
      <p class="muted" role="status" data-test="multi-count-text">{{ t.dues.multi.selected(periods.length) }}</p>
      <ul class="chosen" :aria-label="t.dues.multi.periods">
        <li v-for="p in periods" :key="p" data-test="chosen">
          <span>{{ words(p) }}</span>
          <button type="button" class="btn quiet small" :aria-label="t.dues.multi.remove(words(p))" @click="remove(p)">{{ t.dues.multi.removeShort }}</button>
        </li>
      </ul>
    </template>

    <DuesFields :fields="fields" :prefill="prefill" :amount-hint="t.dues.multi.amountHint" />
    <div class="btn-row">
      <button type="submit" class="btn" :disabled="busy" data-test="multi-save">{{ busy ? t.dues.actions.saving : t.dues.actions.save }}</button>
      <button type="button" class="btn quiet" :disabled="busy" data-test="multi-cancel" @click="emit('cancel')">{{ t.dues.actions.cancel }}</button>
    </div>
  </form>
</template>

<style scoped>
.multi { max-width: var(--w-form); margin: var(--s3) 0 var(--s4); padding: var(--s4); background: var(--sunk); border-radius: var(--radius); }
.multi h3 { margin: 0 0 var(--s2); font-size: var(--fs-item); overflow-wrap: anywhere; }
.multi h4 { margin: var(--s4) 0 var(--s1); font-size: var(--fs-base); }
.adder { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--s2) var(--s4); margin-bottom: var(--s2); }
.adder .btn-row { margin-bottom: var(--s4); }
.problem { margin: 0 0 var(--s2); color: var(--error); font-weight: 600; font-size: var(--fs-small); }
.chosen { list-style: none; margin: 0 0 var(--s4); padding: 0; border-top: 1px solid var(--line); }
.chosen li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2); min-height: var(--target); border-bottom: 1px solid var(--line); }
</style>
