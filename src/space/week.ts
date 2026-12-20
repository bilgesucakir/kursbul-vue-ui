/**
 * Week maths for the course space timetable (Program). A day is a plain calendar date "yyyy-MM-dd" (no time zone);
 * the week starts on Monday. "Today" and an instant's day and time are read in Istanbul time.
 */
const ZONE = 'Europe/Istanbul'
const DAY_MS = 86_400_000

const pad = (n: number): string => String(n).padStart(2, '0')

/** The calendar date as UTC milliseconds, or null when the text is not a real date. */
function parse(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  const ms = Date.UTC(y, mo - 1, d)
  const back = new Date(ms)
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null
  return ms
}

function format(ms: number): string {
  const d = new Date(ms)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

/** True for a real "yyyy-MM-dd". */
export const isIsoDate = (iso: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(iso) && parse(iso) !== null

/** Today's date in Istanbul. */
export function istanbulToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

/** The date an instant falls on in Istanbul, or '' for an unreadable value. */
export function istanbulDay(instant: string): string {
  const d = new Date(instant)
  return Number.isNaN(d.getTime()) ? '' : istanbulToday(d)
}

/** "HH:mm" of an instant in Istanbul, or '' for an unreadable value. */
export function istanbulTime(instant: string): string {
  const d = new Date(instant)
  if (Number.isNaN(d.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d)
  const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? '00'
  return `${get('hour')}:${get('minute')}`
}

/** 1 (Monday) to 7 (Sunday). */
export function weekdayOf(iso: string): number {
  const ms = parse(iso)
  if (ms === null) return 1
  const js = new Date(ms).getUTCDay()
  return js === 0 ? 7 : js
}

export function addDays(iso: string, days: number): string {
  const ms = parse(iso)
  return ms === null ? iso : format(ms + days * DAY_MS)
}

export const addWeeks = (iso: string, weeks: number): string => addDays(iso, weeks * 7)

/** The Monday of the week the date is in. */
export const mondayOf = (iso: string): string => addDays(iso, -(weekdayOf(iso) - 1))

/** The seven dates of the week the date is in, Monday first. */
export function daysOfWeek(iso: string): string[] {
  const start = mondayOf(iso)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

/** Is the day inside the optional from/to dates (both ends included)? "yyyy-MM-dd" strings compare in date order. */
export const isBetween = (day: string, from: string | null, to: string | null): boolean =>
  (!from || day >= from.slice(0, 10)) && (!to || day <= to.slice(0, 10))
