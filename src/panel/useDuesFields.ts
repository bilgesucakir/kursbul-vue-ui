/**
 * The fields every Aidat form shares: the amount (hidden behind "Farklı tutar gir" for a quick record, always open for a
 * correction), the paid-on day and the note. The form owns the values and the messages; `validate()` returns what to send or null.
 * Returned as `reactive`, so a child component can use `fields.amountText` in a template and `v-model` it.
 */
import { computed, reactive, ref } from 'vue'
import { t } from '@/i18n'
import { turkishNow } from './attendanceTime'
import { checkPaidOn, decideAmount, formatAmountInput, NOTE_MAX, noteToSend, noteTooLong } from './duesForm'
import type { AmountProblem, PaidOnProblem } from './duesForm'

export interface DuesFieldValues {
  /** Left out while the amount field was never opened: the API then uses the pre-fill. */
  amount?: number
  paidOn: string
  note?: string
}

export interface DuesFieldsOptions {
  /** The amount the student is pre-filled with (read when needed, so it follows the row). */
  prefill: () => number | null
  /** The correction form: the amount field is always open and required. */
  alwaysAmount?: boolean
  amount?: number | null
  paidOn?: string
  note?: string | null
}

export const amountText = (p: AmountProblem): string =>
  p === 'empty' ? t.dues.fields.amountEmpty : p === 'invalid' ? t.dues.fields.amountInvalid : t.dues.fields.amountRange
export const paidOnText = (p: PaidOnProblem): string =>
  p === 'required'
    ? t.dues.fields.paidOnRequired
    : p === 'invalid'
      ? t.dues.fields.paidOnInvalid
      : p === 'future'
        ? t.dues.fields.paidOnFuture
        : t.dues.fields.paidOnPast

export function useDuesFields(options: DuesFieldsOptions) {
  const today = turkishNow().date
  const alwaysAmount = options.alwaysAmount ?? false
  const start = options.amount ?? options.prefill()
  const revealed = ref(alwaysAmount)
  const amount = ref(start != null ? formatAmountInput(start) : '')
  const paidOn = ref(options.paidOn ?? today)
  const note = ref(options.note ?? '')
  const errors = reactive({ amount: '', paidOn: '', note: '' })

  const showAmount = computed(() => alwaysAmount || revealed.value)
  /** The typed amount differs from the pre-fill (only said when the pre-fill is known). */
  const different = computed(() => {
    const p = options.prefill()
    if (!showAmount.value || p === null) return false
    const d = decideAmount(true, amount.value, p)
    return !d.error && d.different
  })

  function reveal(): void {
    revealed.value = true
    const p = options.prefill()
    if (!amount.value && p !== null) amount.value = formatAmountInput(p)
  }
  /** "Ücreti kullan": back to the pre-fill, the amount is left out of the request. */
  function hide(): void {
    revealed.value = false
    errors.amount = ''
    const p = options.prefill()
    amount.value = p !== null ? formatAmountInput(p) : ''
  }

  function validate(): DuesFieldValues | null {
    errors.amount = ''
    errors.paidOn = ''
    errors.note = ''
    const d = decideAmount(showAmount.value, amount.value, options.prefill())
    if (d.error) errors.amount = amountText(d.error)
    const problem = checkPaidOn(paidOn.value, today)
    if (problem) errors.paidOn = paidOnText(problem)
    if (noteTooLong(note.value)) errors.note = t.dues.fields.noteTooLong(NOTE_MAX)
    if (errors.amount || errors.paidOn || errors.note) return null
    return { amount: d.amount, paidOn: paidOn.value, note: noteToSend(note.value) }
  }

  return reactive({ today, alwaysAmount, revealed, showAmount, amount, paidOn, note, errors, different, reveal, hide, validate })
}

export type DuesFields = ReturnType<typeof useDuesFields>
