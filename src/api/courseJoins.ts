/**
 * Join codes and pending joins, the kurum side (API doc 31). Ids come from the caller, in the path.
 * The code is shown to the kurum on purpose (they give it to the velis); it never goes into an address of ours.
 * Reads are open to every plan; writes need STUDENT_MANAGEMENT (403 PLAN_FEATURE_NOT_INCLUDED).
 */
import { LIST_SIZE } from '@/pageSize'
import { api } from './client'
import type {
  AcceptJoinRequest,
  CourseGender,
  CourseJoin,
  CourseJoinStatus,
  CourseType,
  Gender,
  GuardianRelationship,
  JoinCode,
  JoinCodeRequest,
  LessonFormat,
  Paged,
} from './types'

const enc = encodeURIComponent
const codePath = (providerId: string, courseId: string) =>
  `/api/v1/providers/${enc(providerId)}/courses/${enc(courseId)}/join-code`
const joins = (providerId: string) => `/api/v1/providers/${enc(providerId)}/course-joins`

export interface JoinListParams {
  courseId?: string
  status?: CourseJoinStatus
  /** 0-based. */
  page?: number
  size?: number
}

export const courseJoinApi = {
  /** 404 JOIN_CODE_NOT_FOUND when the course has no code yet (or is archived). */
  getCode: (providerId: string, courseId: string) => api<JoinCode>(codePath(providerId, courseId)),
  /** Creates the code on the first call, later changes the end date and the switch. */
  saveCode: (providerId: string, courseId: string, body: JoinCodeRequest) =>
    api<JoinCode>(codePath(providerId, courseId), { method: 'PUT', body }),
  /** A new code in the same row; the old one stops working at once. */
  renewCode: (providerId: string, courseId: string) => api<JoinCode>(`${codePath(providerId, courseId)}/renew`, { method: 'POST' }),

  list: (providerId: string, params: JoinListParams = {}) => {
    const q = new URLSearchParams()
    if (params.courseId) q.set('courseId', params.courseId)
    if (params.status) q.set('status', params.status)
    q.set('page', String(params.page ?? 0))
    q.set('size', String(params.size ?? LIST_SIZE))
    return api<Paged<CourseJoin>>(`${joins(providerId)}?${q.toString()}`)
  },
  /** All pending joins of the kurum, or of one course with `courseId` (overdue ones are not counted). */
  count: (providerId: string, courseId?: string) =>
    api<{ pending: number }>(`${joins(providerId)}/count${courseId ? `?${new URLSearchParams({ courseId }).toString()}` : ''}`),
  /** With `studentId` the join is matched to that student; without, a new student is created (or the account's own is reused). */
  accept: (providerId: string, joinId: string, body: AcceptJoinRequest = {}) =>
    api<CourseJoin>(`${joins(providerId)}/${enc(joinId)}/accept`, { method: 'POST', body }),
  reject: (providerId: string, joinId: string, reason?: string) =>
    api<CourseJoin>(`${joins(providerId)}/${enc(joinId)}/reject`, { method: 'POST', body: reason ? { reason } : {} }),
}

// ---- the user side (API doc 31 section 1 "User side"): self only, the code always in the body, never in an address ----

/** What the join form needs to know about the course behind a code. */
export interface JoinLookup {
  courseId: string
  courseName: string
  providerName: string
  courseType: CourseType
  lessonFormat: LessonFormat
  ageMin: number | null
  ageMax: number | null
  gender: CourseGender
  genderRequired: boolean
  gradeRequired: boolean
  gradeMin: number | null
  gradeMax: number | null
  allGradeLevels: boolean
}

export interface JoinRequest {
  code: string
  student: { firstName: string; lastName: string; birthDate: string; gender?: Gender; grade?: number }
  guardian?: { firstName: string; lastName: string; phone: string; relationship: GuardianRelationship }
  consents: { privacyNoticeVersion: string; guardianVersion?: string; guardianConsent?: boolean }
}

/** The user's own view of a join (no kurum notes). */
export interface MyCourseJoin {
  id: string
  courseId: string
  courseName: string
  providerName: string
  status: CourseJoinStatus
  studentFirstName: string
  studentLastName: string
  studentBirthDate: string
  rejectReason: string | null
  /** The end of the 30 days of a PENDING join, else null. */
  expiresAt: string | null
  createdAt: string
  decidedAt: string | null
}

const mine = (accountId: string) => `/api/v1/accounts/${enc(accountId)}/course-joins`

export const courseJoinUserApi = {
  /** 404 JOIN_CODE_NOT_FOUND is the one answer for every wrong, off, expired or unusable code. Every lookup counts against the rate limit. */
  lookup: (accountId: string, code: string) => api<JoinLookup>(`${mine(accountId)}/lookup`, { method: 'POST', body: { code } }),
  create: (accountId: string, body: JoinRequest) => api<MyCourseJoin>(mine(accountId), { method: 'POST', body }),
  list: (accountId: string, params: { status?: CourseJoinStatus; page?: number; size?: number } = {}) => {
    const q = new URLSearchParams()
    if (params.status) q.set('status', params.status)
    q.set('page', String(params.page ?? 0))
    q.set('size', String(params.size ?? LIST_SIZE))
    return api<Paged<MyCourseJoin>>(`${mine(accountId)}?${q.toString()}`)
  },
  get: (accountId: string, joinId: string) => api<MyCourseJoin>(`${mine(accountId)}/${enc(joinId)}`),
  /** 409 JOIN_NOT_PENDING when it was answered meanwhile. */
  withdraw: (accountId: string, joinId: string) => api<MyCourseJoin>(`${mine(accountId)}/${enc(joinId)}/withdraw`, { method: 'POST' }),
}
