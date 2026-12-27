/**
 * The payment entry of a course (Aidat tab): what is ticked per student and the sums of the save bar. Pure functions, `today` is always a parameter.
 */
import type { BillingPeriod, DuesStudent, DuesStudentPeriod } from '@/api/types'
import { parseAmount } from './duesForm'

/** How many period columns the table shows at once; the arrows above it move to the others. */
export const SHOWN_COLUMNS = 6

/** What is ticked and typed for one student and not saved yet. */
export interface DuesDraft {
  /** Period keys, oldest first. */
  periods: string[]
  amount: string
  note: string
  /** The day this student paid, for all of their ticked periods. */
  paidOn: string
  amountError: string
  noteError: string
  paidOnError: string
  /** Why the last save of this student failed. */
  error: string
}

/** The key of a period: its start, or "once" for a one-time fee. */
export const periodKey = (p: DuesStudentPeriod): string => p.start ?? 'once'
export const isFuture = (p: DuesStudentPeriod, today: string): boolean => p.start !== null && p.start > today

/** The period that holds today (a one-time fee is always "now"); a term or a lesson: the chosen day. */
export function currentPeriod(s: DuesStudent, today: string, chosen: string | null): DuesStudentPeriod | undefined {
  if (chosen) return s.periods.find((p) => p.start === chosen)
  return s.periods.find((p) => p.start === null || (p.start <= today && (p.end ?? p.start) >= today))
}

/** The column of a period: its month; a year stands under the year it starts in, because every student has their own twelve months. */
export const columnKey = (billing: BillingPeriod, p: DuesStudentPeriod): string => (billing === 'YEARLY' && p.start ? p.start.slice(0, 4) : periodKey(p))
/** Every column of the table, oldest first. */
export const columnsOf = (billing: BillingPeriod, list: DuesStudent[]): string[] => [...new Set(list.flatMap((s) => s.periods.map((p) => columnKey(billing, p))))].sort()
/** The columns in fixed groups of six, oldest first; the last group holds what is left (ten periods: six and four). */
export function columnGroups(columns: string[]): string[][] {
  const out: string[][] = []
  for (let i = 0; i < columns.length; i += SHOWN_COLUMNS) out.push(columns.slice(i, i + SHOWN_COLUMNS))
  return out
}
/** The group that holds today's period (`now`); the first one when every period is still ahead. */
export const currentGroup = (columns: string[], now: string): number => Math.floor(Math.max(0, columns.filter((c) => c <= now).length - 1) / SHOWN_COLUMNS)

/** Has a period up to today without a payment, in one of these columns. */
export const hasUnpaid = (billing: BillingPeriod, s: DuesStudent, today: string, columns: string[]): boolean =>
  s.periods.some((p) => !p.paid && !isFuture(p, today) && columns.includes(columnKey(billing, p)))

/** Students, periods and money of everything that is ticked. An amount that cannot be read counts as 0 (it is refused on save). */
export function draftSum(drafts: Record<string, DuesDraft>): { students: number; periods: number; total: number } {
  const open = Object.values(drafts).filter((d) => d.periods.length > 0)
  return {
    students: open.length,
    periods: open.reduce((n, d) => n + d.periods.length, 0),
    total: open.reduce((n, d) => {
      const a = parseAmount(d.amount)
      return n + (a.ok ? a.value * d.periods.length : 0)
    }, 0),
  }
}
