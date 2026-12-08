/**
 * Periods of Aidat (API doc 33 section 1). The period follows the billing period of the course: a month (MONTHLY), twelve
 * months from the student's own first month (YEARLY), a start date with an optional label (PER_TERM), a lesson date
 * (PER_SESSION) or none (ONE_TIME). All values are "yyyy-MM-dd" days; the screens never do date maths on a Date in the
 * browser's time zone. Pure functions: `today` is always a parameter.
 */
import type { BillingPeriod } from '@/api/types'
import { formatDay, formatMonth } from '@/format'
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

/** A day plus `days` days. */
function addDays(date: string, days: number): string {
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

/** Önceki and Sonraki exist for months and years only. */
export function canStep(billing: BillingPeriod | null): boolean {
  return billing === 'MONTHLY' || billing === 'YEARLY'
}

/** The period before (-1) or after (+1): one month for MONTHLY, twelve for YEARLY. Null where stepping makes no sense. */
export function stepPeriod(billing: BillingPeriod | null, period: string, dir: 1 | -1): string | null {
  if (billing === 'MONTHLY') return addMonths(period, dir) || null
  if (billing === 'YEARLY') return addMonths(period, 12 * dir) || null
  return null
}

/** The period that holds today, as a start: this month, the start month of a year, today (term, lesson) or none. */
export function defaultPeriod(billing: BillingPeriod | null, today: string): string | null {
  return normalizePeriod(billing, today)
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
 * A period in words: "Aralık 2026"; a year "Mart 2026 - Şubat 2027"; a term "Güz dönemi (14 Eylül 2026)" or only the date;
 * a lesson "14 Eylül 2026"; ONE_TIME (stored as 2000-01-01, null in the API) "Tek seferlik".
 */
export function periodWords(billing: BillingPeriod | null, start: string | null, label?: string | null): string {
  if (billing === 'ONE_TIME' || !start) return t.dues.oneTime
  if (billing === 'MONTHLY') return formatMonth(start)
  if (billing === 'YEARLY') return `${formatMonth(start)} - ${formatMonth(addMonths(start, 11))}`
  const day = formatDay(start)
  if (billing === 'PER_TERM' && label?.trim()) return `${label.trim()} (${day})`
  return day
}

/** Consecutive periods from `first`: months for MONTHLY, years for YEARLY. Other billing periods have no "next one": only `first`. At most 36. */
export function buildPeriods(billing: BillingPeriod | null, first: string, count: number): string[] {
  const start = normalizePeriod(billing, first)
  if (!start) return []
  const n = Math.max(0, Math.min(MAX_PERIODS, Math.floor(count)))
  if (n === 0) return []
  if (billing === 'MONTHLY') return Array.from({ length: n }, (_, i) => addMonths(start, i))
  if (billing === 'YEARLY') return Array.from({ length: n }, (_, i) => addMonths(start, 12 * i))
  return [start]
}

/** Adds one period to a list: normalised, without duplicates, oldest first, at most 36 (a longer list is cut, `full` says so). */
export function addPeriod(billing: BillingPeriod | null, list: string[], period: string): { list: string[]; full: boolean } {
  const key = normalizePeriod(billing, period)
  if (!key) return { list, full: false }
  const next = [...new Set([...list, key])].sort()
  if (next.length > MAX_PERIODS) return { list, full: true }
  return { list: next, full: false }
}

/** Merges several periods (for example from "art arda ekle") into a list with the same rules. */
export function mergePeriods(billing: BillingPeriod | null, list: string[], more: string[]): { list: string[]; full: boolean } {
  let cur = list
  let full = false
  for (const p of more) {
    const r = addPeriod(billing, cur, p)
    cur = r.list
    full = full || r.full
  }
  return { list: cur, full }
}

/** Year and month (1 to 12) of a period, for the two selects. */
export function monthParts(period: string): { year: number; month: number } | null {
  const p = parse(period)
  return p ? { year: p[0], month: p[1] } : null
}

/** The first of the month for a year and a month. */
export function fromParts(year: number, month: number): string {
  return `${year}-${pad(month)}-01`
}
