/**
 * Times of a course event (API doc 20). The person picks a day and a time on the Turkish clock (Europe/Istanbul); the API
 * wants ISO instants. Turkey is UTC+3 all year, so the conversion reuses the fixed three hours of attendanceTime.ts and does not
 * depend on the time zone of the browser. Pure functions.
 */
import { formatDay } from '@/format'
import { fromHeldAt, toHeldAt, turkishToMs } from './attendanceTime'

export interface DayAndTime {
  /** "yyyy-MM-dd" */
  date: string
  /** "HH:mm" */
  time: string
}

/** "2026-12-10", "18:30" (Turkish clock) to "2026-12-10T15:30:00Z". Null when either is not real. */
export function toInstant(date: string, time: string): string | null {
  return toHeldAt(date, time)
}

/** An instant as the Turkish day and "HH:mm" (the pickers have no seconds). Null for an unreadable instant. */
export function fromInstant(iso: string): DayAndTime | null {
  const m = fromHeldAt(iso)
  return m ? { date: m.date, time: m.time.slice(0, 5) } : null
}

/** True when the end is before the start. Equal is fine (the API says the same). Anything not real counts as not before. */
export function endsBeforeStart(startDate: string, startTime: string, endDate: string, endTime: string): boolean {
  const s = turkishToMs(startDate, startTime)
  const e = turkishToMs(endDate, endTime)
  return s !== null && e !== null && e < s
}

/** "10 Aralık 2026 18:30" in the active language, on the Turkish clock. Empty for an unreadable instant. */
export function eventMoment(iso: string): string {
  const m = fromInstant(iso)
  return m ? `${formatDay(m.date)} ${m.time}` : ''
}

/**
 * "10 Aralık 2026 18:30 – 19:30" (same day), "10 Aralık 2026 18:30 – 11 Aralık 2026 09:00" (other day) or just the start.
 */
export function eventRange(startsAt: string, endsAt: string | null): string {
  const s = fromInstant(startsAt)
  if (!s) return ''
  const start = `${formatDay(s.date)} ${s.time}`
  if (!endsAt) return start
  const e = fromInstant(endsAt)
  if (!e) return start
  return e.date === s.date ? `${start} – ${e.time}` : `${start} – ${formatDay(e.date)} ${e.time}`
}

/** The Turkish day of an instant in words ("10 Aralık 2026"), for announcements. Empty for an unreadable instant. */
export function turkishDayOf(iso: string): string {
  const m = fromInstant(iso)
  return m ? formatDay(m.date) : ''
}
