/**
 * Time of a yoklama (API doc 32). The person picks a date and a time on the Turkish clock; the API wants an ISO instant
 * (`heldAt`). Turkey is UTC+3 all year with no daylight saving, so the conversion is a fixed three hours and needs no
 * time zone data (and does not depend on the time zone of the browser). Pure functions: `now` is always a parameter.
 */
import type { ScheduleSlot } from '@/api/types'

const HOUR_MS = 3_600_000
export const DAY_MS = 24 * HOUR_MS
/** Europe/Istanbul is UTC+3 all year. */
const TURKEY_OFFSET_MS = 3 * HOUR_MS
/** The API accepts nothing on or before this instant (2000-01-01). */
const EARLIEST_MS = Date.UTC(2000, 0, 1)

const pad = (n: number) => String(n).padStart(2, '0')

export interface TurkishMoment {
  /** "yyyy-MM-dd" */
  date: string
  /** "HH:mm", or "HH:mm:ss" when the seconds are not zero */
  time: string
}

function parseDate(date: string): [number, number, number] | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  const check = new Date(Date.UTC(y, mo - 1, d))
  // a real day only: 31 February would roll over into March
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null
  return [y, mo, d]
}

function parseTime(time: string): [number, number, number] | null {
  const m = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(time)
  if (!m) return null
  const h = Number(m[1])
  const mi = Number(m[2])
  const s = m[3] === undefined ? 0 : Number(m[3])
  if (h > 23 || mi > 59 || s > 59) return null
  return [h, mi, s]
}

/** The instant of a Turkish date and time, in ms since 1970. Null when either is not a real date or time. */
export function turkishToMs(date: string, time: string): number | null {
  const d = parseDate(date)
  const t = parseTime(time)
  if (!d || !t) return null
  return Date.UTC(d[0], d[1] - 1, d[2], t[0], t[1], t[2]) - TURKEY_OFFSET_MS
}

/** "2026-03-10", "15:30" (Turkish clock) to "2026-03-10T12:30:00Z". Null when it is not a real date and time. */
export function toHeldAt(date: string, time: string): string | null {
  const ms = turkishToMs(date, time)
  return ms === null ? null : new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z')
}

/** The same moment on the Turkish clock. The time has seconds only when they are not zero. Null for an unreadable instant. */
export function fromHeldAt(iso: string): TurkishMoment | null {
  const ms = new Date(iso).getTime()
  if (Number.isNaN(ms)) return null
  const d = new Date(ms + TURKEY_OFFSET_MS)
  const date = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
  const hm = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
  const s = d.getUTCSeconds()
  return { date, time: s === 0 ? hm : `${hm}:${pad(s)}` }
}

/** Now on the Turkish clock, to the minute (the pickers have no seconds). */
export function turkishNow(now: Date = new Date()): TurkishMoment {
  const d = new Date(Math.floor(now.getTime() / 60_000) * 60_000)
  const m = fromHeldAt(d.toISOString())
  return { date: m!.date, time: m!.time.slice(0, 5) }
}

/** "15:30:00" (the API's `heldTime`) as "15:30"; the seconds stay only when they are not zero. */
export function shortTime(time: string): string {
  const t = parseTime(time)
  if (!t) return time
  return t[2] === 0 ? `${pad(t[0])}:${pad(t[1])}` : `${pad(t[0])}:${pad(t[1])}:${pad(t[2])}`
}

export type HeldAtProblem = 'required' | 'invalid' | 'future' | 'past'

/**
 * The client side of the API's rule (400 ATTENDANCE_TIME_INVALID): a real date and time, after 2000-01-01 and at most one day in
 * the future. Past dates are free. The API stays the last word.
 */
export function checkHeldAt(date: string, time: string, now: Date = new Date()): HeldAtProblem | null {
  if (!date || !time) return 'required'
  const ms = turkishToMs(date, time)
  if (ms === null) return 'invalid'
  if (ms <= EARLIEST_MS) return 'past'
  if (ms > now.getTime() + DAY_MS) return 'future'
  return null
}

/** The latest day the date picker offers: the Turkish day one day from now. */
export function latestDate(now: Date = new Date()): string {
  return fromHeldAt(new Date(now.getTime() + DAY_MS).toISOString())!.date
}

/** A day plus `days` days (may be negative), "yyyy-MM-dd". Empty for a value that is not a day. */
export function addDays(date: string, days: number): string {
  const d = parseDate(date)
  if (!d) return ''
  const r = new Date(Date.UTC(d[0], d[1] - 1, d[2] + days))
  return `${r.getUTCFullYear()}-${pad(r.getUTCMonth() + 1)}-${pad(r.getUTCDate())}`
}

/** How many days the range holds, both ends included. Null when either end is not a day. */
export function inclusiveDays(from: string, to: string): number | null {
  const a = parseDate(from)
  const b = parseDate(to)
  if (!a || !b) return null
  return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / DAY_MS) + 1
}

/** 1 (Monday) to 7 (Sunday), like `ScheduleSlot.dayOfWeek`. Null when `date` is not a day. */
export function isoWeekday(date: string): number | null {
  const d = parseDate(date)
  if (!d) return null
  return ((new Date(Date.UTC(d[0], d[1] - 1, d[2])).getUTCDay() + 6) % 7) + 1
}

export interface LessonSuggestion {
  date: string
  /** "HH:mm" */
  time: string
  /** 1 (Monday) to 7 */
  dayOfWeek: number
}

/**
 * Quick picks from the course's weekly schedule. Today's lessons come first (earliest first, also the ones still ahead today),
 * then the lessons of the days before, the most recent first, going back at most six days (every weekday is then seen once).
 */
export function lessonSuggestions(slots: ScheduleSlot[], now: Date = new Date(), limit = 4): LessonSuggestion[] {
  const today = turkishNow(now).date
  const out: LessonSuggestion[] = []
  const seen = new Set<string>()
  for (let back = 0; back < 7; back++) {
    const date = addDays(today, -back)
    const dow = isoWeekday(date)
    const day = slots
      .filter((s) => s.dayOfWeek === dow)
      .map((s) => (parseTime(s.startTime) ? `${pad(parseTime(s.startTime)![0])}:${pad(parseTime(s.startTime)![1])}` : ''))
      .filter(Boolean)
      .sort()
    // today earliest first; earlier days latest lesson first (the most recent one is the most likely to be taken now)
    if (back > 0) day.reverse()
    for (const time of day) {
      const key = `${date} ${time}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ date, time, dayOfWeek: dow! })
    }
  }
  return out.slice(0, limit)
}
