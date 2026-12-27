/**
 * Course endpoints (API doc 16). Ids come from the caller, in the path; never a `/me` address.
 * OWNER and STAFF may do all of it (doc 16 "Permissions"); the API answers 403 for anyone else.
 */
import { LIST_SIZE } from '@/pageSize'
import { api } from './client'
import type { Course, CourseCounts, CourseRequest, CourseSort, CoursePage, CourseStatus, CourseType } from './types'

const enc = encodeURIComponent
const base = (providerId: string) => `/api/v1/providers/${enc(providerId)}/courses`
const one = (providerId: string, courseId: string) => `${base(providerId)}/${enc(courseId)}`

export interface CourseListParams {
  status?: CourseStatus
  /** Part of the course name (Turkish letters folded). */
  q?: string
  sort?: CourseSort
  /** 0-based, as the API counts. */
  page?: number
  size?: number
}

export const courseApi = {
  /** The numbers of the status tabs in one request (every status present, 0 when none); `type` narrows all numbers. */
  counts: (providerId: string, type?: CourseType) =>
    api<CourseCounts>(`${base(providerId)}/counts${type ? `?${new URLSearchParams({ type }).toString()}` : ''}`),
  /** `status` filters; without it every course is listed, archived ones too. Default sort: NEWEST (updatedAt desc). */
  list: (providerId: string, params: CourseListParams = {}) => {
    const q = new URLSearchParams()
    if (params.status) q.set('status', params.status)
    if (params.q) q.set('q', params.q)
    if (params.sort) q.set('sort', params.sort)
    q.set('page', String(params.page ?? 0))
    q.set('size', String(params.size ?? LIST_SIZE))
    return api<CoursePage>(`${base(providerId)}?${q.toString()}`)
  },
  get: (providerId: string, courseId: string) => api<Course>(one(providerId, courseId)),
  /** 201, always a DRAFT. */
  create: (providerId: string, body: CourseRequest) => api<Course>(base(providerId), { method: 'POST', body }),
  /** A full replace; `version` is required (409 STALE_VERSION on an old one). Not for archived courses (409 COURSE_ARCHIVED). */
  update: (providerId: string, courseId: string, body: CourseRequest) =>
    api<Course>(one(providerId, courseId), { method: 'PUT', body }),
  /** 409 COURSE_HAS_APPLICATIONS when any application exists: archive instead. */
  remove: (providerId: string, courseId: string) => api(one(providerId, courseId), { method: 'DELETE' }),
  /** DRAFT to PUBLISHED. 409 PROVIDER_INCOMPLETE, COURSE_ON_ADMIN_HOLD, INVALID_COURSE_STATE; 403 MEMBERSHIP_REQUIRED / PLAN_LIMIT_REACHED. */
  publish: (providerId: string, courseId: string) => api<Course>(`${one(providerId, courseId)}/publish`, { method: 'POST' }),
  unpublish: (providerId: string, courseId: string) => api<Course>(`${one(providerId, courseId)}/unpublish`, { method: 'POST' }),
  archive: (providerId: string, courseId: string) => api<Course>(`${one(providerId, courseId)}/archive`, { method: 'POST' }),
  /** 201, a new draft named "<name> (kopya)". */
  duplicate: (providerId: string, courseId: string) => api<Course>(`${one(providerId, courseId)}/duplicate`, { method: 'POST' }),
  setAccepting: (providerId: string, courseId: string, accepting: boolean, version: number) =>
    api<Course>(`${one(providerId, courseId)}/accepting-applications`, { method: 'PUT', body: { accepting, version } }),
}
