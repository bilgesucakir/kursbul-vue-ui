/**
 * Malzeme (equipment) endpoints (API doc 34). A Malzeme tipi is something the kurum owns in numbers ("Forma, 30"); Kursbul keeps
 * the numbers and the history, not single pieces. Ids come from the caller, in the path; never a `/me` address. OWNER and STAFF
 * of the kurum only. Reads, the template and the Excel export are open on every plan; every write (create, edit, delete, increase,
 * adjust, give, take back, the upload check and confirm) needs the plan feature EQUIPMENT (403 PLAN_FEATURE_NOT_INCLUDED).
 */
import { LIST_SIZE } from '@/pageSize'
import { api } from './client'
import { downloadFile } from './download'
import type {
  EquipmentAdjustRequest,
  EquipmentCreateRequest,
  EquipmentGiveCourseRequest,
  EquipmentGiveRequest,
  EquipmentGiveResult,
  EquipmentHistoryEntry,
  EquipmentImportCheck,
  EquipmentImportConfirmRequest,
  EquipmentImportResult,
  EquipmentIncreaseRequest,
  EquipmentItem,
  EquipmentLoan,
  EquipmentLoanFilter,
  EquipmentLoanSort,
  EquipmentPage,
  EquipmentReturnRequest,
  EquipmentReturnResult,
  EquipmentSort,
  EquipmentStockResult,
  EquipmentUpdateRequest,
  StudentEquipment,
} from './types'

const enc = encodeURIComponent
const providerBase = (providerId: string) => `/api/v1/providers/${enc(providerId)}`
const base = (providerId: string) => `${providerBase(providerId)}/equipment`
const one = (providerId: string, itemId: string) => `${base(providerId)}/${enc(itemId)}`

export type TemplateFormat = 'xlsx' | 'csv'
export type TemplateLang = 'tr' | 'en'

export interface EquipmentListParams {
  /** Case-insensitive name search (`%` and `_` are literal). */
  q?: string
  /** Default NAME_ASC. */
  sort?: EquipmentSort
  /** 0-based, as the API counts. */
  page?: number
  /** At most 200. */
  size?: number
}

export interface EquipmentPageParams {
  page?: number
  size?: number
}

export interface EquipmentLoansParams extends EquipmentPageParams {
  status?: EquipmentLoanFilter
}

export interface EquipmentAllLoansParams extends EquipmentLoansParams {
  itemId?: string
  /** Part of the item or the student name. */
  q?: string
  overdueOnly?: boolean
  sort?: EquipmentLoanSort
}

function pageQuery(params: EquipmentPageParams, defaultSize: number): URLSearchParams {
  const q = new URLSearchParams()
  q.set('page', String(params.page ?? 0))
  q.set('size', String(params.size ?? defaultSize))
  return q
}

/** The query string of a list request. An empty search is left out. */
export function equipmentListQuery(params: EquipmentListParams): string {
  const q = new URLSearchParams()
  if (params.q) q.set('q', params.q)
  if (params.sort) q.set('sort', params.sort)
  q.set('page', String(params.page ?? 0))
  q.set('size', String(params.size ?? LIST_SIZE))
  return q.toString()
}

/** The Excel export address. The KVKK flag is always sent as true: the screen only calls this after the person ticked the box. No dates. */
export function equipmentExportPath(providerId: string): string {
  return `${base(providerId)}/export?acknowledgeKvkk=true`
}

export function equipmentTemplatePath(providerId: string, format: TemplateFormat, lang: TemplateLang): string {
  return `${base(providerId)}/import/template?${new URLSearchParams({ format, lang }).toString()}`
}

export const equipmentApi = {
  list: (providerId: string, params: EquipmentListParams = {}) =>
    api<EquipmentPage<EquipmentItem>>(`${base(providerId)}?${equipmentListQuery(params)}`),
  /** 201. 409 EQUIPMENT_ALREADY_EXISTS with `details.existing {id, name, totalQuantity}`. */
  create: (providerId: string, body: EquipmentCreateRequest) => api<EquipmentItem>(base(providerId), { method: 'POST', body }),
  get: (providerId: string, itemId: string) => api<EquipmentItem>(one(providerId, itemId)),
  /** Name and note only (the total never changes here); `version` is required (409 STALE_VERSION). */
  update: (providerId: string, itemId: string, body: EquipmentUpdateRequest) =>
    api<EquipmentItem>(one(providerId, itemId), { method: 'PUT', body }),
  /** 204, only when no loan row ever existed (409 EQUIPMENT_HAS_LOANS). */
  remove: (providerId: string, itemId: string) => api(one(providerId, itemId), { method: 'DELETE' }),
  /** Adet artır. The reason is PURCHASED, set by the API. 400 EQUIPMENT_TOTAL_TOO_LARGE. */
  increase: (providerId: string, itemId: string, body: EquipmentIncreaseRequest) =>
    api<EquipmentStockResult>(`${one(providerId, itemId)}/increase`, { method: 'POST', body }),
  /** Sayımı düzelt. 409 EQUIPMENT_BELOW_OUT. */
  adjust: (providerId: string, itemId: string, body: EquipmentAdjustRequest) =>
    api<EquipmentStockResult>(`${one(providerId, itemId)}/adjustments`, { method: 'POST', body }),
  /** Loans and adjustments of one item, newest first. */
  history: (providerId: string, itemId: string, params: EquipmentPageParams = {}) =>
    api<EquipmentPage<EquipmentHistoryEntry>>(`${one(providerId, itemId)}/history?${pageQuery(params, LIST_SIZE).toString()}`),
  /** 201. Ver to 1 to 200 students, all or nothing. 409 EQUIPMENT_NOT_AVAILABLE with `details {availableQuantity, requestedQuantity}`. */
  give: (providerId: string, itemId: string, body: EquipmentGiveRequest) =>
    api<EquipmentGiveResult>(`${one(providerId, itemId)}/loans`, { method: 'POST', body }),
  /** 201. The same quantity to every student with an open enrolment in the course (at most 200). 400 EQUIPMENT_COURSE_HAS_NO_STUDENTS. */
  giveCourse: (providerId: string, itemId: string, body: EquipmentGiveCourseRequest) =>
    api<EquipmentGiveResult>(`${one(providerId, itemId)}/loans/course`, { method: 'POST', body }),
  /** Geri al; a partial return is allowed. 409 EQUIPMENT_RETURN_TOO_MANY / EQUIPMENT_LOAN_ALREADY_RETURNED / EQUIPMENT_LOAN_NOT_RETURNABLE. */
  returnLoan: (providerId: string, itemId: string, loanId: string, body: EquipmentReturnRequest) =>
    api<EquipmentReturnResult>(`${one(providerId, itemId)}/loans/${enc(loanId)}/return`, { method: 'POST', body }),
  /** The loans of one item; `status` ALL (default), OPEN or CLOSED. */
  loans: (providerId: string, itemId: string, params: EquipmentLoansParams = {}) => {
    const q = pageQuery(params, LIST_SIZE)
    q.set('status', params.status ?? 'ALL')
    return api<EquipmentPage<EquipmentLoan>>(`${one(providerId, itemId)}/loans?${q.toString()}`)
  },
  /** "Verilenler": the loans of the whole kurum, who holds what (a read, never gated). Default: what is still with the students, the latest first. */
  allLoans: (providerId: string, params: EquipmentAllLoansParams = {}) => {
    const q = pageQuery(params, LIST_SIZE)
    if (params.itemId) q.set('itemId', params.itemId)
    if (params.q) q.set('q', params.q)
    q.set('status', params.status ?? 'OPEN')
    if (params.overdueOnly) q.set('overdueOnly', 'true')
    if (params.sort) q.set('sort', params.sort)
    return api<EquipmentPage<EquipmentLoan>>(`${base(providerId)}/loans?${q.toString()}`)
  },
  /** Open returnable loans whose expected-back day is before today. */
  overdue: (providerId: string, params: EquipmentPageParams = {}) =>
    api<EquipmentPage<EquipmentLoan>>(`${base(providerId)}/overdue?${pageQuery(params, LIST_SIZE).toString()}`),
  /** What a student holds now and held before. */
  studentEquipment: (providerId: string, studentId: string, params: EquipmentLoansParams = {}) => {
    const q = pageQuery(params, 10)
    q.set('status', params.status ?? 'ALL')
    return api<StudentEquipment>(`${providerBase(providerId)}/students/${enc(studentId)}/equipment?${q.toString()}`)
  },
  /** Downloads the .xlsx of the stock and of who holds what; returns the file name. 400 KVKK_ACKNOWLEDGEMENT_REQUIRED / EXPORT_TOO_LARGE, 429. */
  exportAll: (providerId: string) => downloadFile(equipmentExportPath(providerId), 'kursbul-malzeme.xlsx'),
  /** The upload template in the language of the screen; open on every plan. Returns the file name. */
  downloadTemplate: (providerId: string, format: TemplateFormat, lang: TemplateLang) =>
    downloadFile(equipmentTemplatePath(providerId, format, lang), `kursbul-${lang === 'en' ? 'equipment-template' : 'malzeme-sablonu'}.${format}`),
  /** Reads the file and answers row by row; saves nothing. Multipart field `file`. 413 EQUIPMENT_FILE_TOO_LARGE, 400 EQUIPMENT_FILE_TYPE_INVALID and others, 429. */
  importCheck: (providerId: string, file: File, lang: TemplateLang) => {
    const form = new FormData()
    form.append('file', file)
    return api<EquipmentImportCheck>(`${base(providerId)}/import/check?${new URLSearchParams({ lang }).toString()}`, { method: 'POST', body: form })
  },
  /** Saves every non-error row in one transaction. 409 EQUIPMENT_STOCK_CHANGED with `details.check` (a fresh check answer). */
  importConfirm: (providerId: string, body: EquipmentImportConfirmRequest, lang: TemplateLang) =>
    api<EquipmentImportResult>(`${base(providerId)}/import/confirm?${new URLSearchParams({ lang }).toString()}`, { method: 'POST', body }),
}
