/** Date helpers for the pickers. A day is "YYYY-MM-DD" and is always read as a local day, so no time zone moves it. */
import { lang } from '@/i18n'

const p2 = (n: number) => String(n).padStart(2, '0')

export function toIso(d: Date): string {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
}

/** A real day as a local Date, or null for anything else ("", "2026-02-31"). */
export function parseIso(iso: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '')
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return toIso(d) === iso ? d : null
}

export function addDays(iso: string, n: number): string {
  const d = parseIso(iso) ?? new Date()
  d.setDate(d.getDate() + n)
  return toIso(d)
}

/** Moves by whole months and keeps the day inside the new month (31 Jan + 1 month = 28 Feb). */
export function addMonths(iso: string, n: number): string {
  const d = parseIso(iso) ?? new Date()
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  d.setDate(Math.min(day, daysInMonth(d.getFullYear(), d.getMonth())))
  return toIso(d)
}

export function daysInMonth(year: number, month0: number): number {
  return new Date(year, month0 + 1, 0).getDate()
}

/** Keeps a day inside min / max (either may be empty). */
export function clampIso(iso: string, min?: string, max?: string): string {
  if (min && iso < min) return min
  if (max && iso > max) return max
  return iso
}

export interface MonthCell {
  iso: string
  day: number
}

/** The weeks of a month, Monday first. Days that belong to the neighbouring months are null. */
export function monthWeeks(year: number, month0: number): (MonthCell | null)[][] {
  const lead = (new Date(year, month0, 1).getDay() + 6) % 7
  const count = daysInMonth(year, month0)
  const cells: (MonthCell | null)[] = Array.from({ length: lead }, () => null)
  for (let day = 1; day <= count; day++) cells.push({ iso: `${year}-${p2(month0 + 1)}-${p2(day)}`, day })
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: (MonthCell | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

/** "6 Ara 2026": a short day for places where the long form does not fit (the range button). */
export function formatShortDay(iso: string): string {
  const d = parseIso(iso)
  if (!d) return ''
  return new Intl.DateTimeFormat(lang.value === 'en' ? 'en-GB' : 'tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }).format(d)
}

/** Quick ranges for the range picker, relative to `today`. */
export function quickRange(kind: 'thisMonth' | 'lastMonth' | 'thisYear', today: string): { from: string; to: string } {
  const d = parseIso(today) ?? new Date()
  const y = d.getFullYear()
  const m = d.getMonth()
  if (kind === 'thisYear') return { from: `${y}-01-01`, to: `${y}-12-31` }
  const first = kind === 'thisMonth' ? new Date(y, m, 1) : new Date(y, m - 1, 1)
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0)
  return { from: toIso(first), to: toIso(last) }
}
