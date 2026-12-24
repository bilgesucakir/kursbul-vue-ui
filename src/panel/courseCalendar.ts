/**
 * The course's Takvim (owner 2026-12-24): one month, Monday first, with what happens in the course on each day: the lessons
 * (the weekly program inside the course dates), the dues period (the reminder's first to last day each month), the announcements
 * (the day they were posted) and the events (the day they start). Pure: the view loads the data and gives "today".
 * Days are "yyyy-MM-dd" on the Turkish calendar.
 */
import type { Announcement, CourseEvent } from '@/api/courseSpace'
import type { DuesReminder, ScheduleSlot } from '@/api/types'
import { fromInstant } from '@/panel/eventTime'

export type CalendarKind = 'lesson' | 'dues' | 'announcement' | 'event'

export interface CalendarItem {
  kind: CalendarKind
  date: string
  /** "HH:mm" for a lesson, an event or an announcement. */
  time?: string
  endTime?: string
  /** The announcement or event title; empty for a lesson and the dues days (the view words them). */
  title: string
  /** Dues: the first or the last day of the period, or a day inside it. */
  dues?: 'first' | 'last' | 'inside'
  place?: string | null
}

const pad = (n: number): string => String(n).padStart(2, '0')
export const isoDay = (y: number, m: number, d: number): string => `${y}-${pad(m)}-${pad(d)}`
const daysIn = (y: number, m: number): number => new Date(Date.UTC(y, m, 0)).getUTCDate()

/** 1 (Monday) to 7 (Sunday). */
export function weekday(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return ((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7) + 1
}

/** The month as whole weeks, Monday first: its days and the few around it that fill its first and last week. */
export function monthGrid(year: number, month: number): string[] {
  const lead = weekday(isoDay(year, month, 1)) - 1
  const cells = Math.ceil((lead + daysIn(year, month)) / 7) * 7
  const out: string[] = []
  for (let i = 0; i < cells; i++) {
    const t = new Date(Date.UTC(year, month - 1, 1 - lead + i))
    out.push(isoDay(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()))
  }
  return out
}

/** The month before or after (December + 1 = January of the next year). */
export function shiftMonth(year: number, month: number, by: number): { year: number; month: number } {
  const t = new Date(Date.UTC(year, month - 1 + by, 1))
  return { year: t.getUTCFullYear(), month: t.getUTCMonth() + 1 }
}

/** Every lesson of the month: each day whose weekday has a slot, inside the course dates (an open end has no limit). */
export function lessonItems(slots: ScheduleSlot[], year: number, month: number, startDate: string | null, endDate: string | null): CalendarItem[] {
  const out: CalendarItem[] = []
  for (let d = 1; d <= daysIn(year, month); d++) {
    const date = isoDay(year, month, d)
    if ((startDate && date < startDate) || (endDate && date > endDate)) continue
    const wd = weekday(date)
    for (const s of slots) {
      if (s.dayOfWeek === wd) out.push({ kind: 'lesson', date, time: s.startTime.slice(0, 5), endTime: s.endTime.slice(0, 5), title: '' })
    }
  }
  return out
}

/**
 * The dues period of the month from the reminder: its first to last day (cut to the month's length). A period that wraps
 * (the 25th to the 5th) covers the end and the start of the month. Nothing when the reminder is off.
 */
export function duesItems(reminder: DuesReminder | null, year: number, month: number): CalendarItem[] {
  if (!reminder?.enabled || reminder.startDay === null || reminder.endDay === null) return []
  const total = daysIn(year, month)
  const start = Math.min(reminder.startDay, total)
  const end = Math.min(reminder.endDay, total)
  const days: number[] = []
  if (start <= end) for (let d = start; d <= end; d++) days.push(d)
  else {
    for (let d = 1; d <= end; d++) days.push(d)
    for (let d = start; d <= total; d++) days.push(d)
  }
  return days.map((d) => ({
    kind: 'dues' as const,
    date: isoDay(year, month, d),
    title: '',
    dues: d === start ? ('first' as const) : d === end ? ('last' as const) : ('inside' as const),
  }))
}

export function announcementItems(list: Announcement[]): CalendarItem[] {
  return list.flatMap((a) => {
    const at = fromInstant(a.createdAt)
    return at ? [{ kind: 'announcement' as const, date: at.date, time: at.time, title: a.title }] : []
  })
}

export function eventItems(list: CourseEvent[]): CalendarItem[] {
  return list.flatMap((e) => {
    const s = fromInstant(e.startsAt)
    if (!s) return []
    const end = e.endsAt ? fromInstant(e.endsAt) : null
    return [{ kind: 'event' as const, date: s.date, time: s.time, endTime: end && end.date === s.date ? end.time : undefined, title: e.title, place: e.place }]
  })
}

const ORDER: Record<CalendarKind, number> = { dues: 0, event: 1, lesson: 2, announcement: 3 }

/** The items of each day: the dues line first, then by time; at the same time events before lessons. */
export function byDay(items: CalendarItem[]): Map<string, CalendarItem[]> {
  const map = new Map<string, CalendarItem[]>()
  for (const it of items) {
    const list = map.get(it.date) ?? []
    list.push(it)
    map.set(it.date, list)
  }
  for (const list of map.values()) {
    list.sort((a, b) => {
      if (a.kind === 'dues' || b.kind === 'dues') return ORDER[a.kind] - ORDER[b.kind]
      return (a.time ?? '').localeCompare(b.time ?? '') || ORDER[a.kind] - ORDER[b.kind]
    })
  }
  return map
}
