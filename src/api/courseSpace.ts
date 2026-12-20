/**
 * The course space (API doc 20): announcements and events per course, the member list, Kurslarım,
 * the combined upcoming events, the in-app notification inbox and the notification switches.
 * Ids come from the caller, in the path (no /me). Members only read; staff (OWNER and STAFF) write.
 */
import { LIST_SIZE } from '@/pageSize'
import { api } from './client'
import type { CourseType, LessonFormat, Paged } from './types'

const enc = encodeURIComponent

export interface Announcement {
  id: string
  courseId: string
  title: string
  body: string
  pinned: boolean
  createdAt: string
  updatedAt: string
  /** Provider side only: how many current members read it, never who. */
  readCount?: number
  /** Provider side only: how many members can read it now. */
  audienceCount?: number
}

export interface AnnouncementRequest {
  title: string
  body: string
  pinned: boolean
}

export interface CourseEvent {
  id: string
  courseId: string
  courseName: string
  title: string
  /** ISO instant. */
  startsAt: string
  endsAt: string | null
  place: string | null
  description: string | null
  linkUrl: string | null
  createdAt: string
  updatedAt: string
  readCount?: number
  audienceCount?: number
}

export interface CourseEventRequest {
  title: string
  startsAt: string
  endsAt: string | null
  place: string | null
  description: string | null
  linkUrl: string | null
}

export interface CourseMember {
  applicationId: string
  applicantFirstName: string
  applicantLastName: string
  acceptedAt: string
}

/**
 * Kurslarım: one accepted application or one open enrolment (a parent with two children sees the course twice, once per child).
 * Enrolment rows (students added by the kurum or through a join code) have no applicationId and cannot be left from here.
 * An older API sends neither source nor studentId nor startDate: a row without source is an application.
 */
export interface MyCourse {
  applicationId: string | null
  source?: 'APPLICATION' | 'ENROLMENT'
  /** Enrolment rows only: the account's own linked student. */
  studentId?: string | null
  /** Enrolment rows only: "YYYY-MM-DD". */
  startDate?: string | null
  courseId: string
  courseType: CourseType
  lessonFormat: LessonFormat
  courseName: string
  providerId: string
  providerName: string
  applicantFirstName: string
  applicantLastName: string
}

/** Attendance of the account's own students in one course (newest session first). `heldTime` is "HH:mm:ss". */
export interface AttendanceSession {
  sessionId: string
  heldAt: string
  heldDate: string
  heldTime: string
  present: boolean
}
export interface StudentAttendance {
  studentId: string
  firstName: string
  lastName: string
  summary: { sessionCount: number; presentCount: number; absentCount: number }
  sessions: AttendanceSession[]
}
export interface CourseAttendance {
  courseId: string
  courseName: string
  students: StudentAttendance[]
}

export type DuesBilling = 'MONTHLY' | 'YEARLY' | 'PER_TERM' | 'PER_SESSION' | 'ONE_TIME'
export interface DuesPayment {
  id: string
  billingPeriod: DuesBilling | null
  periodStart: string | null
  periodEnd: string | null
  periodLabel: string | null
  amount: number
  paidOn: string
}
export interface DuesDue {
  periodStart: string | null
  periodEnd: string | null
  dueDate: string | null
  amount: number
  overdue: boolean
}
export interface StudentDues {
  studentId: string
  firstName: string
  lastName: string
  paidUntil: string | null
  payments: DuesPayment[]
  due: DuesDue[]
}
export interface CourseDues {
  courseId: string
  courseName: string
  billingPeriod: DuesBilling | null
  priceAmount: number | null
  currency: string | null
  courseFree: boolean
  reminder: { enabled: boolean; startDay: number | null; endDay: number | null }
  students: StudentDues[]
}

export type NotificationType =
  | 'APPLICATION_STATUS'
  | 'NEW_APPLICATION'
  | 'TRYOUT_INVITE'
  | 'NEW_MESSAGE'
  | 'NEW_ANNOUNCEMENT'
  | 'NEW_EVENT'
  | 'NEW_COURSE_MATCH'
  | 'DUES_REMINDER'

/** Ids and a status only: no names, titles or texts (doc 20). Keys depend on the type. */
export interface NotificationPayload {
  applicationId?: string
  courseId?: string
  providerId?: string
  announcementId?: string
  eventId?: string
  conversationId?: string
  joinId?: string
  /** "COURSE_JOIN" for join notices. */
  kind?: string
  /** An application or join status, or HEALTH_CONSENT_WITHDRAWN / COURSE_UNAVAILABLE. */
  status?: string
  /** DUES_REMINDER only: "FIRST" (the period starts) or "LAST" (its last day) is in `kind`; the rest names the course and the days. */
  courseName?: string
  providerName?: string
  /** First day of the month of the reminder (ISO date). */
  periodStart?: string
  startDay?: number
  endDay?: number
  /** The end day clamped to this month. */
  dueDay?: number
}

export interface AppNotification {
  id: string
  type: NotificationType
  payload: NotificationPayload
  read: boolean
  readAt: string | null
  createdAt: string
}

export type NotificationChannel = 'PUSH' | 'EMAIL'

export interface NotificationPreference {
  type: NotificationType
  channel: NotificationChannel
  enabled: boolean
}

interface PageParams {
  /** 0-based. */
  page?: number
  size?: number
}

const pageQuery = (p: PageParams, extra: Record<string, string> = {}): string => {
  const q = new URLSearchParams(extra)
  q.set('page', String(p.page ?? 0))
  q.set('size', String(p.size ?? LIST_SIZE))
  return q.toString()
}

const staffCourse = (providerId: string, courseId: string) => `/api/v1/providers/${enc(providerId)}/courses/${enc(courseId)}`
const account = (accountId: string) => `/api/v1/accounts/${enc(accountId)}`
const memberCourse = (accountId: string, courseId: string) => `${account(accountId)}/courses/${enc(courseId)}`

/** Staff side: OWNER and STAFF alike. An archived course answers writes with 409 COURSE_ARCHIVED. */
export const spaceStaffApi = {
  announcements: (providerId: string, courseId: string, p: PageParams = {}) =>
    api<Paged<Announcement>>(`${staffCourse(providerId, courseId)}/announcements?${pageQuery(p)}`),
  createAnnouncement: (providerId: string, courseId: string, body: AnnouncementRequest) =>
    api<Announcement>(`${staffCourse(providerId, courseId)}/announcements`, { method: 'POST', body }),
  updateAnnouncement: (providerId: string, courseId: string, id: string, body: AnnouncementRequest) =>
    api<Announcement>(`${staffCourse(providerId, courseId)}/announcements/${enc(id)}`, { method: 'PUT', body }),
  deleteAnnouncement: (providerId: string, courseId: string, id: string) =>
    api<void>(`${staffCourse(providerId, courseId)}/announcements/${enc(id)}`, { method: 'DELETE' }),

  /** Upcoming (soonest first) or, with past, the events that are over (newest first). */
  events: (providerId: string, courseId: string, past: boolean, p: PageParams = {}) =>
    api<Paged<CourseEvent>>(`${staffCourse(providerId, courseId)}/events?${pageQuery(p, { past: String(past) })}`),
  /** Needs COURSE_SPACE_EVENTS (403 PLAN_FEATURE_NOT_INCLUDED while the plan check is on). */
  createEvent: (providerId: string, courseId: string, body: CourseEventRequest) =>
    api<CourseEvent>(`${staffCourse(providerId, courseId)}/events`, { method: 'POST', body }),
  updateEvent: (providerId: string, courseId: string, id: string, body: CourseEventRequest) =>
    api<CourseEvent>(`${staffCourse(providerId, courseId)}/events/${enc(id)}`, { method: 'PUT', body }),
  deleteEvent: (providerId: string, courseId: string, id: string) =>
    api<void>(`${staffCourse(providerId, courseId)}/events/${enc(id)}`, { method: 'DELETE' }),

  members: (providerId: string, courseId: string, p: PageParams = {}) =>
    api<Paged<CourseMember>>(`${staffCourse(providerId, courseId)}/members?${pageQuery(p)}`),
}

/** Member side: only while the account is accepted; anyone else gets the same 404 COURSE_NOT_FOUND. */
export const spaceMemberApi = {
  myCourses: (accountId: string, p: PageParams = {}) => api<Paged<MyCourse>>(`${account(accountId)}/courses?${pageQuery(p)}`),
  announcements: (accountId: string, courseId: string, p: PageParams = {}) =>
    api<Paged<Announcement>>(`${memberCourse(accountId, courseId)}/announcements?${pageQuery(p)}`),
  /** Lists never mark; this marks one as read (204, idempotent). */
  markAnnouncementRead: (accountId: string, courseId: string, id: string) =>
    api<void>(`${memberCourse(accountId, courseId)}/announcements/${enc(id)}/read`, { method: 'POST' }),
  events: (accountId: string, courseId: string, past: boolean, p: PageParams = {}) =>
    api<Paged<CourseEvent>>(`${memberCourse(accountId, courseId)}/events?${pageQuery(p, { past: String(past) })}`),
  markEventRead: (accountId: string, courseId: string, id: string) =>
    api<void>(`${memberCourse(accountId, courseId)}/events/${enc(id)}/read`, { method: 'POST' }),
  /** Upcoming events of every course the account is in, soonest first, each with its course name. */
  upcomingEvents: (accountId: string, p: PageParams = {}) => api<Paged<CourseEvent>>(`${account(accountId)}/events?${pageQuery(p)}`),
  /** The account's own students' attendance in the course, newest first; `students` is empty when none is linked. */
  attendance: (accountId: string, courseId: string, size = 50) => api<CourseAttendance>(`${memberCourse(accountId, courseId)}/attendance?size=${size}`),
  /** Dues: the period, what is due and what was paid, per linked student. The kurum records payments; Kursbul takes none. */
  dues: (accountId: string, courseId: string) => api<CourseDues>(`${memberCourse(accountId, courseId)}/dues`),
}

/** Any account, self only. */
export const notificationApi = {
  list: (accountId: string, unreadOnly: boolean, p: PageParams = {}) =>
    api<Paged<AppNotification>>(`${account(accountId)}/notifications?${pageQuery(p, { unreadOnly: String(unreadOnly) })}`),
  unreadCount: (accountId: string) => api<{ unread: number }>(`${account(accountId)}/notifications/unread-count`),
  markRead: (accountId: string, id: string) =>
    api<AppNotification>(`${account(accountId)}/notifications/${enc(id)}/read`, { method: 'POST' }),
  markAllRead: (accountId: string) => api<{ updated: number }>(`${account(accountId)}/notifications/read-all`, { method: 'POST' }),
  preferences: (accountId: string) => api<{ preferences: NotificationPreference[] }>(`${account(accountId)}/notification-preferences`),
  /** Only the listed switches change. */
  savePreferences: (accountId: string, preferences: NotificationPreference[]) =>
    api<{ preferences: NotificationPreference[] }>(`${account(accountId)}/notification-preferences`, { method: 'PUT', body: { preferences } }),
}
