/**
 * Periods of Aidat (API doc 33 section 1). The period follows the billing period of the course: a month (MONTHLY), twelve
 * months from the student's own first month (YEARLY), the months the kurum picks (PER_TERM), a lesson date
 * (PER_SESSION) or none (ONE_TIME). All values are "yyyy-MM-dd" days; the screens never do date maths on a Date in the
 * browser's time zone. Pure functions: `today` is always a parameter.
 */
import type { BillingPeriod } from '@/api/types'
import { formatDay, formatMonth, formatMonths } from '@/format'
import { t } from '@/i18n'

/** At most this many periods in one request (POST multi-period). */
export const MAX_PERIODS = 36
/** The API refuses a period before this day or more than 24 months after today (400 DUES_PERIOD_INVALID). */
export const EARLIEST_PERIOD = '2000-01-01'
const MONTHS_AHEAD = 24

const pad = (n: number) => String(n).padStart(2, '0')

function parse(date: string): [number, number, number] | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  const check = new Date(Date.UTC(y, mo - 1, d))
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null
  return [y, mo, d]
}

/** The first day of the month of `date`; empty when `date` is not a day. */
export function monthStart(date: string): string {
  const p = parse(date)
  return p ? `${p[0]}-${pad(p[1])}-01` : ''
}

/** The first day of the month `n` months from the month of `date` (n may be negative). Empty when `date` is not a day. */
export function addMonths(date: string, n: number): string {
  const p = parse(date)
  if (!p) return ''
  const d = new Date(Date.UTC(p[0], p[1] - 1 + n, 1))
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-01`
}

/** The last day of the month of `date`. */
export function endOfMonth(date: string): string {
  const next = addMonths(date, 1)
  const p = parse(next)
  if (!p) return ''
  const d = new Date(Date.UTC(p[0], p[1] - 1, 0))
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

/** A day plus `days` days (may be negative). */
export function addDays(date: string, days: number): string {
  const p = parse(date)
  if (!p) return ''
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + days))
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

/** Which input the picker shows: a month, the start month of twelve, a date, or nothing. */
export type PickerKind = 'month' | 'year' | 'date' | 'none'
export function pickerKind(billing: BillingPeriod | null): PickerKind {
  switch (billing) {
    case 'MONTHLY':
      return 'month'
    case 'YEARLY':
      return 'year'
    case 'PER_TERM':
    case 'PER_SESSION':
      return 'date'
    default:
      return 'none'
  }
}

/** The key the API stores for a chosen day: the first of the month for months and years, the day itself for terms and lessons, none for ONE_TIME. */
export function normalizePeriod(billing: BillingPeriod | null, date: string): string | null {
  switch (billing) {
    case 'MONTHLY':
    case 'YEARLY':
      return monthStart(date) || null
    case 'PER_TERM':
    case 'PER_SESSION':
      return parse(date) ? date : null
    default:
      return null
  }
}

/** The last day of a period (`periodEnd` in the API's answers). Null for ONE_TIME. */
export function periodEnd(billing: BillingPeriod | null, start: string | null): string | null {
  if (!start) return null
  if (billing === 'MONTHLY') return endOfMonth(start) || null
  if (billing === 'YEARLY') return addDays(addMonths(start, 12), -1) || null
  if (billing === 'PER_TERM' || billing === 'PER_SESSION') return start
  return null
}

/** The latest period the API takes: 24 months after today. */
export function latestPeriod(today: string): string {
  const p = parse(today)
  if (!p) return ''
  const d = new Date(Date.UTC(p[0], p[1] - 1 + MONTHS_AHEAD, p[2]))
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

/** Is the period one the API takes (not before 2000, not more than 24 months after today)? */
export function periodAllowed(billing: BillingPeriod | null, period: string, today: string): boolean {
  const key = normalizePeriod(billing, period)
  if (!key) return billing === 'ONE_TIME'
  return key >= EARLIEST_PERIOD && key <= latestPeriod(today)
}

/**
 * A period in words: "Aralık 2026"; a year "Mart 2026 - Şubat 2027"; a term "Mart – Mayıs 2026", an old one without an end "Güz dönemi (14 Eylül 2026)" or only the date
 * ("Dönemlik" when no term is entered yet); a lesson "14 Eylül 2026"; ONE_TIME (stored as 2000-01-01, null in the API) "Tek seferlik".
 */
export function periodWords(billing: BillingPeriod | null, start: string | null, label?: string | null, end?: string | null): string {
  if (billing === 'PER_TERM' && !start) return t.courses.billings.PER_TERM! // no term entered yet
  if (billing === 'ONE_TIME' || !start) return t.dues.oneTime
  if (billing === 'MONTHLY') return formatMonth(start)
  if (billing === 'YEARLY') return `${formatMonth(start)} - ${formatMonth(addMonths(start, 11))}`
  const day = billing === 'PER_TERM' && end && end !== start ? termWords(start, end) : formatDay(start)
  if (billing === 'PER_TERM' && label?.trim()) return `${label.trim()} (${day})`
  return day
}

/** Whole months by their names, other terms by their days. */
const termWords = (start: string, end: string): string =>
  start === monthStart(start) && end === endOfMonth(end) ? formatMonths(start, end) : `${formatDay(start)} – ${formatDay(end)}`

/** A term is at most this many months long (the API refuses a longer one). */
const TERM_MONTHS = 24
/** How far back a term can begin in the list. */
const TERM_MONTHS_BACK = 24

/** The first and last day of the chosen term, as whole months: what the address says, else the month of today. */
export function termRange(from: string, to: string, today: string): { start: string; end: string } {
  const start = periodAllowed('PER_TERM', monthStart(from), today) ? monthStart(from) : monthStart(today)
  const end = endOfMonth(to)
  return { start, end: end >= start && end < addMonths(start, TERM_MONTHS) ? end : endOfMonth(start) }
}

/** The months a term can begin in, oldest first; the chosen one is always there. */
export function startMonths(chosen: string, today: string): string[] {
  const list = Array.from({ length: TERM_MONTHS_BACK + MONTHS_AHEAD + 1 }, (_, i) => addMonths(today, i - TERM_MONTHS_BACK))
  return list.includes(chosen) ? list : [chosen, ...list].sort()
}
/** The months a term can end in, by their last day. */
export const endMonths = (start: string): string[] => Array.from({ length: TERM_MONTHS }, (_, i) => endOfMonth(addMonths(start, i)))
/** The end after the start moved: the term keeps its length. */
export function movedEnd(oldStart: string, end: string, start: string): string {
  const at = endMonths(oldStart).indexOf(end)
  return endOfMonth(addMonths(start, Math.max(0, at)))
}
