/**
 * Application endpoints (API doc 19). Ids come from the caller, in the path; never a `/me` address.
 * Applicant side: self only. Provider side: OWNER and STAFF equally. Health data is in the detail answers only, never in a list.
 * Nothing here logs or stores a request or an answer.
 */
import { LIST_SIZE } from '@/pageSize'
import { api } from './client'
import { downloadFile } from './download'
import type {
  ApplicationDetail,
  ApplicationRequest,
  ApplicationSort,
  ApplicationStatus,
  ApplicationSummary,
  Paged,
  ProviderApplicationSummary,
  RejectRequest,
  RemoveRequest,
  TryoutInvitationRequest,
} from './types'

const enc = encodeURIComponent
const accountBase = (accountId: string) => `/api/v1/accounts/${enc(accountId)}/applications`
const accountOne = (accountId: string, applicationId: string) => `${accountBase(accountId)}/${enc(applicationId)}`
const providerBase = (providerId: string) => `/api/v1/providers/${enc(providerId)}/applications`
const providerOne = (providerId: string, applicationId: string) => `${providerBase(providerId)}/${enc(applicationId)}`

export interface AccountApplicationListParams {
  status?: ApplicationStatus
  /** 0-based, as the API counts. */
  page?: number
  size?: number
}

export interface ProviderApplicationListParams {
  /** Only for the all-courses list; the per-course list has the course in the path. */
  courseId?: string
  status?: ApplicationStatus
  /** true = only the new ones (nobody of the kurum has opened them), false = only the seen ones. */
  unseen?: boolean
  /** Part of the applicant's name. */
  q?: string
  sort?: ApplicationSort
  page?: number
  size?: number
}

/** The query string of the applicant's list. Empty filters are left out. */
export function accountListQuery(params: AccountApplicationListParams): string {
  const q = new URLSearchParams()
  if (params.status) q.set('status', params.status)
  q.set('page', String(params.page ?? 0))
  q.set('size', String(params.size ?? LIST_SIZE))
  return q.toString()
}

/** The query string of the provider's lists. Empty filters are left out. */
export function providerListQuery(params: ProviderApplicationListParams): string {
  const q = new URLSearchParams()
  if (params.courseId) q.set('courseId', params.courseId)
  if (params.status) q.set('status', params.status)
  if (params.unseen !== undefined) q.set('unseen', String(params.unseen))
  if (params.q) q.set('q', params.q)
  if (params.sort) q.set('sort', params.sort)
  q.set('page', String(params.page ?? 0))
  q.set('size', String(params.size ?? LIST_SIZE))
  return q.toString()
}

export const applicationApi = {
  /** 201 the new application. The error codes are in doc 19 ("The checks, in this order"). */
  submit: (accountId: string, body: ApplicationRequest) => api<ApplicationDetail>(accountBase(accountId), { method: 'POST', body }),
  /** Newest first, every status. */
  list: (accountId: string, params: AccountApplicationListParams = {}) =>
    api<Paged<ApplicationSummary>>(`${accountBase(accountId)}?${accountListQuery(params)}`),
  /** The tryout details are in the answer only while TRYOUT_PENDING. */
  get: (accountId: string, applicationId: string) => api<ApplicationDetail>(accountOne(accountId, applicationId)),
  /** Only from SUBMITTED, IN_REVIEW, TRYOUT_PENDING (else 409 INVALID_STATUS_TRANSITION). */
  withdraw: (accountId: string, applicationId: string) => api<ApplicationDetail>(`${accountOne(accountId, applicationId)}/withdraw`, { method: 'POST' }),
  /** Only from ACCEPTED. */
  leave: (accountId: string, applicationId: string) => api<ApplicationDetail>(`${accountOne(accountId, applicationId)}/leave`, { method: 'POST' }),
  /** 204. Deletes the health answers; the application stays. 404 HEALTH_CONSENT_NOT_FOUND without an active health consent. */
  withdrawHealthConsent: (accountId: string, applicationId: string) =>
    api(`${accountOne(accountId, applicationId)}/health-consent`, { method: 'DELETE' }),
}

export const providerApplicationApi = {
  /** Downloads the .xlsx with every application of one course and returns the file name. 400 EXPORT_TOO_LARGE / KVKK_ACKNOWLEDGEMENT_REQUIRED, 429. */
  exportCourse: (providerId: string, courseId: string) =>
    downloadFile(
      `/api/v1/providers/${encodeURIComponent(providerId)}/courses/${encodeURIComponent(courseId)}/exports/applicants.xlsx?acknowledgeKvkk=true`,
      'basvurular.xlsx',
    ),
  /** `unseen: true` with `size: 1` is the menu count (`totalElements`). */
  list: (providerId: string, params: ProviderApplicationListParams = {}) =>
    api<Paged<ProviderApplicationSummary>>(`${providerBase(providerId)}?${providerListQuery(params)}`),
  listForCourse: (providerId: string, courseId: string, params: Omit<ProviderApplicationListParams, 'courseId'> = {}) =>
    api<Paged<ProviderApplicationSummary>>(`/api/v1/providers/${enc(providerId)}/courses/${enc(courseId)}/applications?${providerListQuery(params)}`),
  /** Opening marks it seen for the whole kurum (once). Health data is decrypted here. */
  get: (providerId: string, applicationId: string) => api<ApplicationDetail>(providerOne(providerId, applicationId)),
  /** Every action sends the `version` read (409 STALE_VERSION when someone else changed it). */
  review: (providerId: string, applicationId: string, version: number) =>
    api<ApplicationDetail>(`${providerOne(providerId, applicationId)}/review`, { method: 'POST', body: { version } }),
  tryoutInvitation: (providerId: string, applicationId: string, body: TryoutInvitationRequest) =>
    api<ApplicationDetail>(`${providerOne(providerId, applicationId)}/tryout-invitation`, { method: 'POST', body }),
  accept: (providerId: string, applicationId: string, version: number) =>
    api<ApplicationDetail>(`${providerOne(providerId, applicationId)}/accept`, { method: 'POST', body: { version } }),
  reject: (providerId: string, applicationId: string, body: RejectRequest) =>
    api<ApplicationDetail>(`${providerOne(providerId, applicationId)}/reject`, { method: 'POST', body }),
  remove: (providerId: string, applicationId: string, body: RemoveRequest) =>
    api<ApplicationDetail>(`${providerOne(providerId, applicationId)}/remove`, { method: 'POST', body }),
}
