/**
 * Student and enrolment endpoints (API doc 30). Ids come from the caller, in the path; never a `/me` address.
 * OWNER and STAFF of the kurum may read; writes also need the plan feature STUDENT_MANAGEMENT (403 PLAN_FEATURE_NOT_INCLUDED).
 */
import { api } from './client'
import type {
  EnrolRequest,
  Enrolment,
  EnrolmentUpdateRequest,
  Paged,
  Student,
  StudentCreateRequest,
  StudentSort,
  StudentSource,
  StudentStatus,
  StudentSummary,
  StudentUpdateRequest,
} from './types'

const enc = encodeURIComponent
const base = (providerId: string) => `/api/v1/providers/${enc(providerId)}/students`
const one = (providerId: string, studentId: string) => `${base(providerId)}/${enc(studentId)}`
const enrolments = (providerId: string, studentId: string) => `${one(providerId, studentId)}/enrolments`

export interface StudentListParams {
  /** An open enrolment in this course. */
  courseId?: string
  status?: StudentStatus
  source?: StudentSource
  /** Name search (max 100 characters; Turkish letters are folded by the API). */
  q?: string
  sort?: StudentSort
  /** 0-based, as the API counts. */
  page?: number
  size?: number
}

/** The query string of a list request. Empty filters are left out. */
export function studentListQuery(params: StudentListParams): string {
  const q = new URLSearchParams()
  if (params.courseId) q.set('courseId', params.courseId)
  if (params.status) q.set('status', params.status)
  if (params.source) q.set('source', params.source)
  if (params.q) q.set('q', params.q)
  if (params.sort) q.set('sort', params.sort)
  q.set('page', String(params.page ?? 0))
  q.set('size', String(params.size ?? 20))
  return q.toString()
}

export const studentApi = {
  list: (providerId: string, params: StudentListParams = {}) =>
    api<Paged<StudentSummary>>(`${base(providerId)}?${studentListQuery(params)}`),
  get: (providerId: string, studentId: string) => api<Student>(one(providerId, studentId)),
  /** 201, a MANUAL student. With `courseIds` the whole request fails or nothing is saved. */
  create: (providerId: string, body: StudentCreateRequest) => api<Student>(base(providerId), { method: 'POST', body }),
  /** A full replace of the editable form; `version` is required (409 STALE_VERSION). */
  update: (providerId: string, studentId: string, body: StudentUpdateRequest) =>
    api<Student>(one(providerId, studentId), { method: 'PUT', body }),
  /** 409 STUDENT_HAS_APPLICATION_ENROLMENTS while an application enrolment is open. */
  setStatus: (providerId: string, studentId: string, status: StudentStatus) =>
    api<Student>(`${one(providerId, studentId)}/status`, { method: 'POST', body: { status } }),
  /** 204, MANUAL students only (409 STUDENT_FROM_APPLICATION / STUDENT_NOT_MANUAL / STUDENT_HAS_EQUIPMENT_OUT). */
  remove: (providerId: string, studentId: string) => api(one(providerId, studentId), { method: 'DELETE' }),

  /** 201. 409 NO_ACTIVE_DISCOUNT when `keepDiscountedPrice` is set and the course has no active İndirim. */
  enrol: (providerId: string, studentId: string, body: EnrolRequest) =>
    api<Enrolment>(enrolments(providerId, studentId), { method: 'POST', body }),
  /** 409 ENROLMENT_FROM_APPLICATION for an enrolment an application opened. */
  endEnrolment: (providerId: string, studentId: string, enrolmentId: string, endDate?: string) =>
    api<Enrolment>(`${enrolments(providerId, studentId)}/${enc(enrolmentId)}/end`, {
      method: 'POST',
      ...(endDate ? { body: { endDate } } : {}),
    }),
  updateEnrolment: (providerId: string, studentId: string, enrolmentId: string, body: EnrolmentUpdateRequest) =>
    api<Enrolment>(`${enrolments(providerId, studentId)}/${enc(enrolmentId)}`, { method: 'PUT', body }),
}
