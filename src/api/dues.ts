/**
 * Aidat (dues) endpoints (API doc 33). Kursbul only records: a record says "this student paid this period of this course".
 * Ids come from the caller, in the path; never a `/me` address. OWNER and STAFF of the kurum only. Reads, the history and the
 * Excel export are open on every plan; record, bulk, multi-period, correct and cancel need the plan feature DUES
 * (403 PLAN_FEATURE_NOT_INCLUDED). Records are never deleted.
 */
import { LIST_SIZE } from '@/pageSize'
import { api } from './client'
import { downloadFile } from './download'
import type {
  DuesBulkRequest,
  DuesBulkResult,
  DuesCancelRequest,
  DuesCorrectRequest,
  DuesCourseView,
  DuesMultiPeriodRequest,
  DuesRecord,
  DuesRecordRequest,
  DuesReminder,
  DuesReminderRequest,
  DuesStatusRow,
  DuesTotals,
  Paged,
} from './types'

const enc = encodeURIComponent
const providerBase = (providerId: string) => `/api/v1/providers/${enc(providerId)}`
const base = (providerId: string, courseId: string) => `${providerBase(providerId)}/courses/${enc(courseId)}/dues`
const one = (providerId: string, courseId: string, duesId: string) => `${base(providerId, courseId)}/${enc(duesId)}`

export interface DuesExportParams {
  from: string
  /** Empty: one day (the API takes `to` = `from`). */
  to?: string
}

/** The export query. The KVKK flag is always sent as true: the screen only calls this after the person ticked the box. */
function exportQuery(params: DuesExportParams): string {
  const q = new URLSearchParams()
  q.set('from', params.from)
  if (params.to) q.set('to', params.to)
  q.set('acknowledgeKvkk', 'true')
  return q.toString()
}

/** The export address of one course (`courseId` given) or of every course of the kurum. */
export function duesExportPath(providerId: string, courseId: string | null, params: DuesExportParams): string {
  const root = courseId ? base(providerId, courseId) : `${providerBase(providerId)}/dues`
  return `${root}/export?${exportQuery(params)}`
}

export interface DuesTotalsParams {
  from?: string
  to?: string
  /** Only this course (404 COURSE_NOT_FOUND for a foreign one). */
  courseId?: string
}

/** The query of a totals request. Empty filters are left out (the API then reads 1 January of this year up to today). */
export function duesTotalsQuery(params: DuesTotalsParams): string {
  const q = new URLSearchParams()
  if (params.from) q.set('from', params.from)
  if (params.to) q.set('to', params.to)
  if (params.courseId) q.set('courseId', params.courseId)
  return q.toString()
}

export interface DuesHistoryParams {
  /** 0-based, as the API counts. */
  page?: number
  size?: number
}

export interface DuesStatusParams {
  courseId?: string
  /** Only the students whose period of today is not recorded. */
  overdueOnly?: boolean
  /** 0-based, as the API counts. */
  page?: number
  size?: number
}

/** The query of the paid-until view. Empty filters are left out. */
export function duesStatusQuery(params: DuesStatusParams): string {
  const q = new URLSearchParams()
  if (params.courseId) q.set('courseId', params.courseId)
  if (params.overdueOnly) q.set('overdueOnly', 'true')
  q.set('page', String(params.page ?? 0))
  q.set('size', String(params.size ?? LIST_SIZE))
  return q.toString()
}

export const duesApi = {
  /** The paid-until view: one row per student and course with aidat, sorted by course then name (a read, never gated). */
  status: (providerId: string, params: DuesStatusParams = {}) =>
    api<Paged<DuesStatusRow>>(`${providerBase(providerId)}/dues/status?${duesStatusQuery(params)}`),
  /** The records of the period that holds `period` (a day; default today; ignored for ONE_TIME) and the students with no record. A course that became free answers 200 with `courseFree: true` (old records only). */
  course: (providerId: string, courseId: string, period?: string | null) =>
    api<DuesCourseView>(`${base(providerId, courseId)}${period ? `?${new URLSearchParams({ period }).toString()}` : ''}`),
  /** 201. 409 DUES_ALREADY_RECORDED; 400 STUDENT_NOT_ENROLLED, DUES_PERIOD_REQUIRED, DUES_PERIOD_INVALID, DUES_PAID_ON_INVALID. */
  record: (providerId: string, courseId: string, body: DuesRecordRequest) => api<DuesRecord>(base(providerId, courseId), { method: 'POST', body }),
  /** One period for many students (at most 200); a student that already has a record is skipped and listed. */
  bulk: (providerId: string, courseId: string, body: DuesBulkRequest) =>
    api<DuesBulkResult>(`${base(providerId, courseId)}/bulk`, { method: 'POST', body }),
  /** 201, one record per period, oldest first; all or nothing (at most 36 periods). */
  multiPeriod: (providerId: string, courseId: string, body: DuesMultiPeriodRequest) =>
    api<DuesRecord[]>(`${base(providerId, courseId)}/multi-period`, { method: 'POST', body }),
  /** One record, also a cancelled one. */
  get: (providerId: string, courseId: string, duesId: string) => api<DuesRecord>(one(providerId, courseId, duesId)),
  /** The amount, the paid-on day and the note change (a missing note clears it); `version` is required (409 STALE_VERSION, 409 DUES_CANCELLED). */
  correct: (providerId: string, courseId: string, duesId: string, body: DuesCorrectRequest) =>
    api<DuesRecord>(one(providerId, courseId, duesId), { method: 'PUT', body }),
  /** The reason is required. The record stays visible as cancelled and its period can be recorded again. */
  cancel: (providerId: string, courseId: string, duesId: string, body: DuesCancelRequest) =>
    api<DuesRecord>(`${one(providerId, courseId, duesId)}/cancel`, { method: 'POST', body }),
  /** The payment reminder of a monthly course (OWNER and STAFF). 400 DUES_REMINDER_MONTHLY_ONLY for a free or not monthly course. */
  reminder: (providerId: string, courseId: string) => api<DuesReminder>(`${base(providerId, courseId)}/reminder`),
  /** Turns the reminder on or changes the days (1 to 31, start not after end; a day past the month end means its last day). 400 DUES_REMINDER_MONTHLY_ONLY / VALIDATION_FAILED, 403 PLAN_FEATURE_NOT_INCLUDED. */
  saveReminder: (providerId: string, courseId: string, body: DuesReminderRequest) =>
    api<DuesReminder>(`${base(providerId, courseId)}/reminder`, { method: 'PUT', body }),
  /** 204: turns the reminder off. */
  removeReminder: (providerId: string, courseId: string) => api<void>(`${base(providerId, courseId)}/reminder`, { method: 'DELETE' }),
  /** The records of one student across the courses of the kurum, cancelled ones too, newest period first. */
  history: (providerId: string, studentId: string, params: DuesHistoryParams = {}) =>
    api<Paged<DuesRecord>>(
      `${providerBase(providerId)}/students/${enc(studentId)}/dues?${new URLSearchParams({ page: String(params.page ?? 0), size: String(params.size ?? 10) }).toString()}`,
    ),
  totals: (providerId: string, params: DuesTotalsParams = {}) => {
    const q = duesTotalsQuery(params)
    return api<DuesTotals>(`${providerBase(providerId)}/dues/totals${q ? `?${q}` : ''}`)
  },
  /** Downloads the .xlsx of one course and returns the file name. 400 EXPORT_RANGE_INVALID / EXPORT_TOO_LARGE / KVKK_ACKNOWLEDGEMENT_REQUIRED, 429. */
  exportCourse: (providerId: string, courseId: string, params: DuesExportParams) =>
    downloadFile(duesExportPath(providerId, courseId, params), 'kursbul-aidat.xlsx'),
  /** The same for every course of the kurum. */
  exportAll: (providerId: string, params: DuesExportParams) => downloadFile(duesExportPath(providerId, null, params), 'kursbul-aidat.xlsx'),
}
