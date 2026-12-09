/**
 * The forms of the Kurs alanı tab: what is checked before sending and the request that goes out (API doc 20).
 * The API stays the last word (limits: title 150, body 5000, place 200, description 2000, link 300).
 */
import type { AnnouncementRequest, CourseEventRequest } from '@/api/courseSpace'
import { externalUrl } from '@/search/safeLink'
import { endsBeforeStart, toInstant } from './eventTime'

export const LIMITS = { title: 150, body: 5000, place: 200, description: 2000, link: 300 } as const

export interface AnnouncementValues {
  title: string
  body: string
  pinned: boolean
}
export type AnnouncementErrors = Partial<Record<'title' | 'body', 'required'>>

export const emptyAnnouncement = (): AnnouncementValues => ({ title: '', body: '', pinned: false })

export function checkAnnouncement(f: AnnouncementValues): AnnouncementErrors {
  const e: AnnouncementErrors = {}
  if (!f.title.trim()) e.title = 'required'
  if (!f.body.trim()) e.body = 'required'
  return e
}

export function announcementRequest(f: AnnouncementValues): AnnouncementRequest {
  return { title: f.title.trim(), body: f.body.trim(), pinned: f.pinned }
}

export interface EventValues {
  title: string
  startDate: string
  startTime: string
  endDate: string
  endTime: string
  place: string
  description: string
  link: string
}
export type EventErrorKey = 'title' | 'start' | 'end' | 'link'
export type EventProblem = 'required' | 'incomplete' | 'beforeStart' | 'invalid'
export type EventErrors = Partial<Record<EventErrorKey, EventProblem>>

export const emptyEvent = (): EventValues => ({
  title: '', startDate: '', startTime: '', endDate: '', endTime: '', place: '', description: '', link: '',
})

export function checkEvent(f: EventValues): EventErrors {
  const e: EventErrors = {}
  if (!f.title.trim()) e.title = 'required'
  if (!f.startDate || !f.startTime) e.start = 'required'
  else if (toInstant(f.startDate, f.startTime) === null) e.start = 'invalid'
  if (f.endDate || f.endTime) {
    if (!f.endDate || !f.endTime) e.end = 'incomplete'
    else if (toInstant(f.endDate, f.endTime) === null) e.end = 'invalid'
    else if (!e.start && endsBeforeStart(f.startDate, f.startTime, f.endDate, f.endTime)) e.end = 'beforeStart'
  }
  if (f.link.trim() && externalUrl(f.link) === null) e.link = 'invalid'
  return e
}

const orNull = (s: string): string | null => (s.trim() ? s.trim() : null)

/** Call only when `checkEvent` found nothing. */
export function eventRequest(f: EventValues): CourseEventRequest {
  return {
    title: f.title.trim(),
    startsAt: toInstant(f.startDate, f.startTime)!,
    endsAt: f.endDate && f.endTime ? toInstant(f.endDate, f.endTime) : null,
    place: orNull(f.place),
    description: orNull(f.description),
    linkUrl: orNull(f.link),
  }
}

/** "123 karakter kaldı" text only near the limit (within `near` characters), else nothing. */
export function remaining(length: number, max: number, near: number): number | null {
  const left = max - length
  return left <= near ? Math.max(0, left) : null
}
