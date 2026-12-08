/**
 * Yoklama (attendance) endpoints of one course (API doc 32). Ids come from the caller, in the path; never a `/me` address.
 * OWNER and STAFF of the kurum only. Reads are open on every plan; create, update and delete need the plan feature
 * ATTENDANCE (403 PLAN_FEATURE_NOT_INCLUDED). The export is a read (plan feature EXPORT_EXCEL, on for every plan).
 */
import { api } from './client'
import { downloadFile } from './download'
import type {
  AttendanceCreateRequest,
  AttendanceSession,
  AttendanceSummary,
  AttendanceUpdateRequest,
  Paged,
  Roster,
} from './types'

const enc = encodeURIComponent
const base = (providerId: string, courseId: string) =>
  `/api/v1/providers/${enc(providerId)}/courses/${enc(courseId)}/attendance`
const one = (providerId: string, courseId: string, sessionId: string) => `${base(providerId, courseId)}/${enc(sessionId)}`

export interface AttendanceListParams {
  /** A day, "yyyy-MM-dd" (Turkish day, both ends included). */
  from?: string
  to?: string
  /** 0-based, as the API counts. */
  page?: number
  size?: number
}

/** The query string of a list request. Empty filters are left out. */
export function attendanceListQuery(params: AttendanceListParams): string {
  const q = new URLSearchParams()
  if (params.from) q.set('from', params.from)
  if (params.to) q.set('to', params.to)
  q.set('page', String(params.page ?? 0))
  q.set('size', String(params.size ?? 20))
  return q.toString()
}

export interface AttendanceExportParams {
  from: string
  /** Empty: one day (the API takes `to` = `from`). */
  to?: string
}

/** The export address. The KVKK flag is always sent as true: the screen only calls this after the person ticked the box. */
export function attendanceExportPath(providerId: string, courseId: string, params: AttendanceExportParams): string {
  const q = new URLSearchParams()
  q.set('from', params.from)
  if (params.to) q.set('to', params.to)
  q.set('acknowledgeKvkk', 'true')
  return `${base(providerId, courseId)}/export?${q.toString()}`
}

export const attendanceApi = {
  /** The students with an enrolment open on the Turkish day of `at` (an ISO instant; without it: now). */
  roster: (providerId: string, courseId: string, at?: string) =>
    api<Roster>(`${base(providerId, courseId)}/roster${at ? `?${new URLSearchParams({ at }).toString()}` : ''}`),
  list: (providerId: string, courseId: string, params: AttendanceListParams = {}) =>
    api<Paged<AttendanceSummary>>(`${base(providerId, courseId)}?${attendanceListQuery(params)}`),
  get: (providerId: string, courseId: string, sessionId: string) => api<AttendanceSession>(one(providerId, courseId, sessionId)),
  /** 201. Roster students that are not listed are saved absent. 409 ATTENDANCE_ALREADY_EXISTS for the same course and second. */
  create: (providerId: string, courseId: string, body: AttendanceCreateRequest) =>
    api<AttendanceSession>(base(providerId, courseId), { method: 'POST', body }),
  /** A full replace of the time and the entries; `version` is required (409 STALE_VERSION). */
  update: (providerId: string, courseId: string, sessionId: string, body: AttendanceUpdateRequest) =>
    api<AttendanceSession>(one(providerId, courseId, sessionId), { method: 'PUT', body }),
  /** 204; the entries go with it. */
  remove: (providerId: string, courseId: string, sessionId: string) =>
    api(one(providerId, courseId, sessionId), { method: 'DELETE' }),
  /** Downloads the .xlsx and returns the file name. 400 EXPORT_RANGE_INVALID / EXPORT_TOO_LARGE / KVKK_ACKNOWLEDGEMENT_REQUIRED, 429. */
  exportFile: (providerId: string, courseId: string, params: AttendanceExportParams) =>
    downloadFile(attendanceExportPath(providerId, courseId, params), 'kursbul-yoklama.xlsx'),
}
