/**
 * The small rules of the Aidat forms (API doc 33 sections 3 and 7): reading an amount the way a person writes it, the
 * pre-fill and the "different amount" decision, the paid-on date, the note and the reason of a cancel. Kursbul only records:
 * nothing here charges, bills or reminds. The API stays the last word on every rule.
 */
import { lang } from '@/i18n'

export const NOTE_MAX = 500
export const REASON_MAX = 500
export const AMOUNT_MAX = 1_000_000

export type AmountProblem = 'empty' | 'invalid' | 'range'
export type AmountResult = { ok: true; value: number } | { ok: false; reason: AmountProblem }

function groupsOk(digits: string, sep: string): boolean {
  const parts = digits.split(sep)
  return parts.length >= 2 && /^[1-9]\d{0,2}$/.test(parts[0]!) && parts.slice(1).every((p) => /^\d{3}$/.test(p))
}

/**
 * Reads an amount as written: "1250,50", "1250.50", "1.250,50", "1,250.50", "1.800", "1800 TL". With both separators the last
 * one is the decimal mark; a single separator followed by exactly three digits is a thousands mark ("1.800" is 1800), otherwise
 * it is the decimal mark. At most two decimals. Above 0 and at most 1 000 000.
 */
export function parseAmount(text: string): AmountResult {
  const s = text.trim().replace(/\s+/g, '').replace(/(tl|₺)$/i, '')
  if (!s) return { ok: false, reason: 'empty' }
  if (!/^[0-9.,]+$/.test(s)) return { ok: false, reason: 'invalid' }
  const lastDot = s.lastIndexOf('.')
  const lastComma = s.lastIndexOf(',')
  let intPart = s
  let frac = ''
  if (lastDot >= 0 && lastComma >= 0) {
    const at = Math.max(lastDot, lastComma)
    const decimal = s[at]!
    const thousands = decimal === '.' ? ',' : '.'
    const left = s.slice(0, at)
    if (left.includes(decimal)) return { ok: false, reason: 'invalid' }
    if (left.includes(thousands) && !groupsOk(left, thousands)) return { ok: false, reason: 'invalid' }
    intPart = left.split(thousands).join('')
    frac = s.slice(at + 1)
  } else if (lastDot >= 0 || lastComma >= 0) {
    const sep = lastDot >= 0 ? '.' : ','
    const parts = s.split(sep)
    const last = parts[parts.length - 1]!
    if (parts.length > 2 || last.length === 3) {
      if (!groupsOk(s, sep)) return { ok: false, reason: 'invalid' }
      intPart = parts.join('')
    } else {
      intPart = parts[0]!
      frac = last
      if (!frac) return { ok: false, reason: 'invalid' }
    }
  }
  if (frac.length > 2) return { ok: false, reason: 'invalid' }
  const value = Number(`${intPart || '0'}.${frac || '0'}`)
  if (!Number.isFinite(value)) return { ok: false, reason: 'invalid' }
  if (value <= 0 || value > AMOUNT_MAX) return { ok: false, reason: 'range' }
  return { ok: true, value }
}

/** An amount for an input: "1800" or "1250,50" (decimal comma in Turkish, point in English). */
export function formatAmountInput(n: number): string {
  const text = Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, '')
  return lang.value === 'en' ? text : text.replace('.', ',')
}

/** Two amounts are the same when they agree to the cent (80 and 80.00). */
export function sameAmount(a: number, b: number): boolean {
  return Math.round(a * 100) === Math.round(b * 100)
}

/** What Kaydet sends for the amount. `amount` is left out when the field was never opened: the API then uses the pre-fill. */
export interface AmountDecision {
  amount?: number
  /** The amount differs from the pre-fill: the row will carry the "farklı tutar" mark (the API computes the flag itself). */
  different: boolean
  error?: AmountProblem
}

export function decideAmount(revealed: boolean, typed: string, prefill: number | null): AmountDecision {
  if (!revealed) return { different: false }
  const r = parseAmount(typed)
  if (!r.ok) return { different: false, error: r.reason }
  return { amount: r.value, different: prefill === null || !sameAmount(r.value, prefill) }
}

/** The amount a student is pre-filled with: what the API says, else the personal amount, else the course's regular price (never the İndirim). */
export function rowPrefill(row: { prefillAmount: number | null; personalAmount: number | null }, coursePrice: number | null): number | null {
  return row.prefillAmount ?? row.personalAmount ?? coursePrice
}

export type PaidOnProblem = 'required' | 'invalid' | 'future' | 'past'

/** The paid-on date: a real day, not before 2000 and not after today (400 DUES_PAID_ON_INVALID). */
export function checkPaidOn(paidOn: string, today: string): PaidOnProblem | null {
  if (!paidOn) return 'required'
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(paidOn)
  if (!m) return 'invalid'
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) return 'invalid'
  if (paidOn < '2000-01-01') return 'past'
  if (paidOn > today) return 'future'
  return null
}

/** The note as it is sent: trimmed, or left out when blank. */
export function noteToSend(note: string): string | undefined {
  const n = note.trim()
  return n ? n : undefined
}

export const noteTooLong = (note: string): boolean => note.trim().length > NOTE_MAX

export type ReasonProblem = 'required' | 'tooLong'
export function checkReason(reason: string): ReasonProblem | null {
  const r = reason.trim()
  if (!r) return 'required'
  return r.length > REASON_MAX ? 'tooLong' : null
}

/** The reasons of a skipped student in a bulk answer. Only ALREADY_RECORDED exists today; anything else reads as "skipped". */
export type SkipReason = 'ALREADY_RECORDED' | 'OTHER'
export function skipReason(reason: string): SkipReason {
  return reason === 'ALREADY_RECORDED' ? 'ALREADY_RECORDED' : 'OTHER'
}
