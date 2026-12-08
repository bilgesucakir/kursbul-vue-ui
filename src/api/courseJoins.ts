/**
 * Join codes and pending joins, the kurum side (API doc 31). Ids come from the caller, in the path.
 * The code is shown to the kurum on purpose (they give it to the velis); it never goes into an address of ours.
 * Reads are open to every plan; writes need STUDENT_MANAGEMENT (403 PLAN_FEATURE_NOT_INCLUDED).
 */
import { api } from './client'
import type { AcceptJoinRequest, CourseJoin, CourseJoinStatus, JoinCode, JoinCodeRequest, Paged } from './types'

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
    q.set('size', String(params.size ?? 20))
    return api<Paged<CourseJoin>>(`${joins(providerId)}?${q.toString()}`)
  },
  /** All pending joins of the kurum (overdue ones are not counted). */
  count: (providerId: string) => api<{ pending: number }>(`${joins(providerId)}/count`),
  /** With `studentId` the join is matched to that student; without, a new student is created (or the account's own is reused). */
  accept: (providerId: string, joinId: string, body: AcceptJoinRequest = {}) =>
    api<CourseJoin>(`${joins(providerId)}/${enc(joinId)}/accept`, { method: 'POST', body }),
  reject: (providerId: string, joinId: string, reason?: string) =>
    api<CourseJoin>(`${joins(providerId)}/${enc(joinId)}/reject`, { method: 'POST', body: reason ? { reason } : {} }),
}
