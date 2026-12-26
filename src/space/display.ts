/**
 * Shared bits of the course space (Kurs alanı) and the notification inbox: dates in Istanbul time, the sentence and the link
 * of a notification. Payloads hold ids and a status only (API doc 20), so the sentence comes from the type and the status.
 */
import type { AppNotification, MyCourse } from '@/api/courseSpace'
import { lang, t } from '@/i18n'

const ZONE = 'Europe/Istanbul'
const locale = (): string => (lang.value === 'en' ? 'en-GB' : 'tr-TR')

/** "9 Aralık 2026 14:05" in Istanbul time. Empty for an unreadable value. */
export function formatIstanbul(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat(locale(), { dateStyle: 'long', timeStyle: 'short', timeZone: ZONE }).format(d)
}

/** The payment days of an aidat reminder in its month: "1-5 Aralık" (only "1-5" without a readable month). */
function duesDates(periodStart: string | undefined, start: number, end: number): string {
  const m = /^(\d{4})-(\d{2})-/.exec(periodStart ?? '')
  const last = m ? Math.min(end, new Date(Number(m[1]), Number(m[2]), 0).getDate()) : end
  const first = Math.min(start, last)
  const days = first === last ? `${first}` : `${first}-${last}`
  return m ? `${days} ${new Intl.DateTimeFormat(locale(), { month: 'long' }).format(new Date(Number(m[1]), Number(m[2]) - 1, 1))}` : days
}

/** "9 Aralık 2026" in Istanbul time. */
export function formatIstanbulDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat(locale(), { dateStyle: 'long', timeZone: ZONE }).format(d)
}

const dayKey = (d: Date): string => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(d)

/** An event's time: "9 Aralık 2026 14:00 – 15:30", or "– 10 Aralık 2026 09:00" when it ends on another day. */
export function formatEventRange(startsAt: string, endsAt: string | null): string {
  const start = formatIstanbul(startsAt)
  if (!endsAt) return start
  const s = new Date(startsAt)
  const e = new Date(endsAt)
  if (Number.isNaN(e.getTime())) return start
  if (dayKey(s) === dayKey(e)) {
    const time = new Intl.DateTimeFormat(locale(), { timeStyle: 'short', timeZone: ZONE }).format(e)
    return `${start} – ${time}`
  }
  return `${start} – ${formatIstanbul(endsAt)}`
}

/** A notification's time: "şimdi", "5 dakika önce", "2 saat önce", then a short date and time ("9 Ara 14:05"). */
export function formatNotificationTime(iso: string, now: Date = new Date()): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const minutes = Math.floor((now.getTime() - d.getTime()) / 60_000)
  if (minutes < 1) return t.notifications.ago.now
  if (minutes < 60) return t.notifications.ago.minutes(minutes)
  if (minutes < 24 * 60) return t.notifications.ago.hours(Math.floor(minutes / 60))
  return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: ZONE }).format(d)
}

/** The name as shown ("Elif Kaya"). */
export const personName = (first: string, last: string): string => `${first} ${last}`.trim()

const norm = (s: string): string => s.trim().toLocaleLowerCase('tr-TR')

/** True when the course row is for someone other than the signed-in account (a child). Unknown account name: never claims it is. */
export function isForOther(row: Pick<MyCourse, 'applicantFirstName' | 'applicantLastName'>, ownFirst: string | null, ownLast: string | null): boolean {
  if (ownFirst === null || ownLast === null) return false
  return norm(personName(row.applicantFirstName, row.applicantLastName)) !== norm(personName(ownFirst, ownLast))
}

/** The sentence of a notification, worded for the side that reads it. */
export function notificationText(n: AppNotification, manager: boolean): string {
  const p = n.payload
  const status = p.status ?? ''
  const s = t.notifications
  if (p.kind === 'COURSE_JOIN') {
    if (manager) return s.managerJoin[status] ?? s.managerJoinOther
    return s.userJoin[status] ?? s.other
  }
  switch (n.type) {
    case 'DUES_REMINDER': {
      const course = p.courseName ?? ''
      if (p.kind === 'LAST') return s.duesLast(course)
      if (p.kind === 'FIRST' && typeof p.startDay === 'number' && typeof p.endDay === 'number') return s.duesFirst(course, duesDates(p.periodStart, p.startDay, p.endDay))
      return s.other
    }
    case 'NEW_ANNOUNCEMENT':
      return s.newAnnouncement
    case 'NEW_EVENT':
      return s.newEvent
    case 'TRYOUT_INVITE':
      return s.tryoutInvite
    case 'NEW_MESSAGE':
      return s.newMessage
    case 'NEW_COURSE_MATCH':
      return s.newCourseMatch
    case 'NEW_APPLICATION':
      return s.newApplication
    case 'APPLICATION_STATUS':
      if (status === 'HEALTH_CONSENT_WITHDRAWN') return s.healthWithdrawn
      if (status === 'COURSE_UNAVAILABLE') return s.courseUnavailable
      if (manager) return s.managerApp[status] ?? s.managerAppOther
      return s.userApp[status] ?? s.other
    default:
      return s.other
  }
}

/** Where opening the notification goes, or null when there is nothing to open. Ids are path segments, encoded. */
export function notificationLink(n: AppNotification, manager: boolean): string | null {
  const p = n.payload
  const enc = encodeURIComponent
  if (p.kind === 'COURSE_JOIN') {
    if (manager) return p.courseId ? `/panel/courses/${enc(p.courseId)}/members` : null
    return '/my-courses'
  }
  switch (n.type) {
    case 'DUES_REMINDER':
      return !manager && p.courseId ? `/my-courses/${enc(p.courseId)}` : null
    case 'NEW_ANNOUNCEMENT':
      return !manager && p.courseId ? `/my-courses/${enc(p.courseId)}` : null
    case 'NEW_EVENT':
      return !manager && p.courseId ? `/my-courses/${enc(p.courseId)}?view=events` : null
    case 'NEW_MESSAGE':
      return p.conversationId ? `${manager ? '/panel/messages' : '/messages'}/${enc(p.conversationId)}` : manager ? '/panel/messages' : '/messages'
    case 'NEW_COURSE_MATCH':
      return p.courseId ? `/courses/${enc(p.courseId)}` : null
    case 'APPLICATION_STATUS':
    case 'TRYOUT_INVITE':
    case 'NEW_APPLICATION':
      if (!p.applicationId) return null
      return manager ? `/panel/applications/${enc(p.applicationId)}` : `/applications/${enc(p.applicationId)}`
    default:
      return null
  }
}

/** What a notification is about, for the colour of its badge (Design 3.0). Anything unknown is "other" (soft grey). */
export type NotificationKind = 'application' | 'message' | 'space' | 'dues' | 'cancel' | 'match' | 'other'

const ENDED_STATUSES = new Set(['REJECTED', 'REMOVED', 'WITHDRAWN', 'LEFT', 'COURSE_UNAVAILABLE', 'HEALTH_CONSENT_WITHDRAWN'])

export function notificationKind(n: AppNotification): NotificationKind {
  const status = n.payload.status ?? ''
  if (n.payload.kind === 'COURSE_JOIN') return ENDED_STATUSES.has(status) ? 'cancel' : 'application'
  switch (n.type) {
    case 'NEW_MESSAGE':
      return 'message'
    case 'NEW_ANNOUNCEMENT':
    case 'NEW_EVENT':
      return 'space'
    case 'DUES_REMINDER':
      return 'dues'
    case 'NEW_COURSE_MATCH':
      return 'match'
    case 'APPLICATION_STATUS':
      return ENDED_STATUSES.has(status) ? 'cancel' : 'application'
    case 'NEW_APPLICATION':
    case 'TRYOUT_INVITE':
      return 'application'
    default:
      return 'other'
  }
}

/** The Istanbul calendar day of a notification, as a sortable key (notifications of one day share it). Empty for an unreadable value. */
export function notificationDayKey(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : dayKey(d)
}

/** "Bugün", "Dün", or the day and month ("9 Aralık", with the year when it is not this year), in Istanbul time. */
export function notificationDayLabel(iso: string, now: Date = new Date()): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const key = dayKey(d)
  if (key === dayKey(now)) return t.notifications.today
  if (key === dayKey(new Date(now.getTime() - 24 * 60 * 60 * 1000))) return t.notifications.yesterday
  const sameYear = key.slice(0, 4) === dayKey(now).slice(0, 4)
  return new Intl.DateTimeFormat(locale(), sameYear ? { day: 'numeric', month: 'long', timeZone: ZONE } : { day: 'numeric', month: 'long', year: 'numeric', timeZone: ZONE }).format(d)
}
