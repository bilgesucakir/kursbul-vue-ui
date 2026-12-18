/**
 * Every admin route (API doc 23, 28 section 3) and the two-factor routes (doc 23 section 9, doc 13).
 * All calls go through the shared client. Pages are 1-based here (as the address shows them) and 0-based on the wire.
 *
 * Rules kept here:
 *  - an email goes in the body of `lookupAccount`, never in an address;
 *  - every action takes a note (optional, at most 500 characters, no personal data); edits and the plan switch need one;
 *  - an answer 403 `ADMIN_2FA_REQUIRED` from any admin route calls the handler set with `onTwoFactorRequired`
 *    (the admin frame sends the admin to /admin/two-factor), then the error is thrown on as usual.
 */
import { LIST_SIZE } from '@/pageSize'
import { DEVICE_LABEL } from '@/constants'
import { api, ApiError } from './client'
import type {
  AccountFilters,
  ActivityFilters,
  AdminAccountChanges,
  AdminAccountItem,
  AdminAccountView,
  AdminActivityEntry,
  AdminApplicationDetail,
  AdminApplicationFilters,
  AdminApplicationItem,
  AdminBranchTree,
  AdminCourseAction,
  AdminCourseDetail,
  AdminCourseFilters,
  AdminCourseItem,
  AdminCustomBranch,
  AdminDeletionResult,
  AdminEdit,
  AdminImageFilters,
  AdminImageItem,
  AdminImageRemoved,
  AdminMembershipFilters,
  AdminMembershipItem,
  AdminMessageRemoved,
  AdminOverview,
  AdminProviderFilters,
  AdminProviderItem,
  AdminProviderView,
  AdminTransitStopsEdit,
  PromoteBranchRequest,
  PromoteBranchResult,
  AdminPromotion,
  AdminPromotionRequest,
  PlanSwitch,
  PromotionStatus,
  ReportFilters,
  AdminReportDetail,
  AdminReportItem,
  TwoFactorConfirmed,
  TwoFactorEnrolment,
  TwoFactorStatus,
} from './adminTypes'
import type { AuthResponse, Course, CourseRequest, LocationRequest, Paged, Provider, ProviderLocation, ProviderRequest, TransitStop } from './types'

const enc = encodeURIComponent
const BASE = '/api/v1/admin'

type Params = Record<string, string | number | boolean | null | undefined>

/** `?a=1&b=2` from the parameters that have a value; nothing (an empty string) when there is none. */
export function query(params: Params): string {
  const usp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue
    usp.set(k, String(v))
  }
  const s = usp.toString()
  return s ? `?${s}` : ''
}

/** The paging part: the page is 1-based here, 0-based on the wire. */
function paging(page: number, size?: number): Params {
  return { page: Math.max(0, page - 1), size }
}

/** Optional note body of an action: left out when blank. */
function noteBody(note?: string | null): { note: string } | undefined {
  const n = note?.trim()
  return n ? { note: n } : undefined
}

let twoFactorHandler: (() => void) | null = null
/** The admin frame registers where an admin without two-factor goes. Returns a function that removes the handler. */
export function onTwoFactorRequired(handler: () => void): () => void {
  twoFactorHandler = handler
  return () => {
    if (twoFactorHandler === handler) twoFactorHandler = null
  }
}

/** Runs an admin call; a 403 ADMIN_2FA_REQUIRED triggers the handler once and is thrown on. */
async function call<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (e) {
    if (e instanceof ApiError && e.status === 403 && e.code === 'ADMIN_2FA_REQUIRED') twoFactorHandler?.()
    throw e
  }
}

export const adminApi = {
  // ---- Overview
  overview: () => call(() => api<AdminOverview>(`${BASE}/overview`)),

  // ---- Reports
  reports: (filters: ReportFilters = {}, page = 1, size = LIST_SIZE) =>
    call(() => api<Paged<AdminReportItem>>(`${BASE}/reports${query({ ...filters, ...paging(page, size) })}`)),
  /** Logged by the API (ADMIN_REPORT_VIEWED). */
  report: (reportId: string) => call(() => api<AdminReportDetail>(`${BASE}/reports/${enc(reportId)}`)),
  /** Only an OPEN report (else 409 REPORT_NOT_OPEN). Does not act on the target. */
  resolveReport: (reportId: string, note?: string) =>
    call(() => api<AdminReportItem>(`${BASE}/reports/${enc(reportId)}/resolve`, { method: 'POST', body: noteBody(note) ?? {} })),
  dismissReport: (reportId: string, note?: string) =>
    call(() => api<AdminReportItem>(`${BASE}/reports/${enc(reportId)}/dismiss`, { method: 'POST', body: noteBody(note) ?? {} })),

  // ---- Moderation actions (409 when nothing would change)
  deactivateProvider: (providerId: string, note?: string) =>
    call(() => api<AdminProviderView>(`${BASE}/providers/${enc(providerId)}/deactivate`, { method: 'POST', body: noteBody(note) ?? {} })),
  activateProvider: (providerId: string, note?: string) =>
    call(() => api<AdminProviderView>(`${BASE}/providers/${enc(providerId)}/activate`, { method: 'POST', body: noteBody(note) ?? {} })),
  suspendAccount: (accountId: string, note?: string) =>
    call(() => api<AdminAccountView>(`${BASE}/accounts/${enc(accountId)}/suspend`, { method: 'POST', body: noteBody(note) ?? {} })),
  reactivateAccount: (accountId: string, note?: string) =>
    call(() => api<AdminAccountView>(`${BASE}/accounts/${enc(accountId)}/reactivate`, { method: 'POST', body: noteBody(note) ?? {} })),
  /** PUBLISHED to DRAFT plus admin hold; the note is shown to the provider's team. */
  unpublishCourse: (courseId: string, note?: string) =>
    call(() => api<AdminCourseAction>(`${BASE}/courses/${enc(courseId)}/unpublish`, { method: 'POST', body: noteBody(note) ?? {} })),
  releaseCourseHold: (courseId: string, note?: string) =>
    call(() => api<AdminCourseAction>(`${BASE}/courses/${enc(courseId)}/release-hold`, { method: 'POST', body: noteBody(note) ?? {} })),
  /** The body becomes the fixed marker "[removed by admin]". */
  removeMessage: (messageId: string, note?: string) =>
    call(() => api<AdminMessageRemoved>(`${BASE}/messages/${enc(messageId)}/remove`, { method: 'POST', body: noteBody(note) ?? {} })),
  deleteImage: (imageId: string, note?: string) =>
    call(() => api<AdminImageRemoved>(`${BASE}/images/${enc(imageId)}`, { method: 'DELETE', body: noteBody(note) })),

  // ---- Activity log
  activity: (filters: ActivityFilters = {}, page = 1, size = LIST_SIZE) =>
    call(() => api<Paged<AdminActivityEntry>>(`${BASE}/activity${query({ ...filters, ...paging(page, size) })}`)),

  // ---- Accounts
  /** The exact email goes in the body, never in the address. Logged. 404 ACCOUNT_NOT_FOUND. */
  lookupAccount: (email: string) => call(() => api<AdminAccountView>(`${BASE}/accounts/lookup`, { method: 'POST', body: { email } })),
  /** No email, phone or birth date in the items. Every page is logged. `q` is a name search. */
  accounts: (filters: AccountFilters = {}, page = 1, size = LIST_SIZE) =>
    call(() => api<Paged<AdminAccountItem>>(`${BASE}/accounts${query({ ...filters, ...paging(page, size) })}`)),
  /** Logged. Has the email, phone and birth date: the one place they are shown. */
  account: (accountId: string) => call(() => api<AdminAccountView>(`${BASE}/accounts/${enc(accountId)}`)),
  editAccount: (accountId: string, edit: AdminEdit<AdminAccountChanges>) =>
    call(() => api<AdminAccountView>(`${BASE}/accounts/${enc(accountId)}`, { method: 'PATCH', body: { note: edit.note, changes: edit.changes } })),
  /** 409 SOLE_PROVIDER_OWNER, ADMIN_ACCOUNT_PROTECTED. */
  deleteAccount: (accountId: string, note?: string) =>
    call(() => api<AdminDeletionResult>(`${BASE}/accounts/${enc(accountId)}`, { method: 'DELETE', body: noteBody(note) })),

  // ---- Providers
  providers: (filters: AdminProviderFilters = {}, page = 1, size = LIST_SIZE) =>
    call(() => api<Paged<AdminProviderItem>>(`${BASE}/providers${query({ ...filters, ...paging(page, size) })}`)),
  /** Logged. */
  provider: (providerId: string) => call(() => api<AdminProviderView>(`${BASE}/providers/${enc(providerId)}`)),
  /** The owner's own ProviderResponse comes back (the full profile). */
  editProvider: (providerId: string, edit: AdminEdit<Partial<ProviderRequest>> & { version: number }) =>
    call(() => api<Provider>(`${BASE}/providers/${enc(providerId)}`, { method: 'PATCH', body: edit })),
  editLocation: (providerId: string, locationId: string, edit: AdminEdit<Partial<LocationRequest>> & { version: number }) =>
    call(() => api<ProviderLocation>(`${BASE}/providers/${enc(providerId)}/locations/${enc(locationId)}`, { method: 'PATCH', body: edit })),
  /** Replaces the whole list of stops of a location (the admin has no suggestions route). Note required. */
  replaceTransitStops: (providerId: string, locationId: string, edit: AdminTransitStopsEdit) =>
    call(() => api<TransitStop[]>(`${BASE}/providers/${enc(providerId)}/locations/${enc(locationId)}/transit-stops`, { method: 'PUT', body: edit })),
  deleteProvider: (providerId: string, note?: string) =>
    call(() => api<AdminDeletionResult>(`${BASE}/providers/${enc(providerId)}`, { method: 'DELETE', body: noteBody(note) })),
  /** Only to fix a problem; the note is required. 409 NO_RUNNING_MEMBERSHIP, PLAN_ALREADY_SET. */
  changePlan: (providerId: string, plan: PlanSwitch, note: string) =>
    call(() => api<AdminProviderView>(`${BASE}/providers/${enc(providerId)}/membership/plan`, { method: 'POST', body: { plan, note } })),

  // ---- Courses
  courses: (filters: AdminCourseFilters = {}, page = 1, size = LIST_SIZE) =>
    call(() => api<Paged<AdminCourseItem>>(`${BASE}/courses${query({ ...filters, ...paging(page, size) })}`)),
  course: (courseId: string) => call(() => api<AdminCourseDetail>(`${BASE}/courses/${enc(courseId)}`)),
  /** Discount fields are edited here like any other (`discountType`, `discountValue`, `discountEndsAt`; all null clears). */
  editCourse: (courseId: string, edit: AdminEdit<Partial<CourseRequest>> & { version: number }) =>
    call(() => api<Course>(`${BASE}/courses/${enc(courseId)}`, { method: 'PATCH', body: edit })),
  /** 409 COURSE_HAS_APPLICATIONS. */
  deleteCourse: (courseId: string, note?: string) =>
    call(() => api<AdminDeletionResult>(`${BASE}/courses/${enc(courseId)}`, { method: 'DELETE', body: noteBody(note) })),

  // ---- Applications (no health data)
  applications: (filters: AdminApplicationFilters = {}, page = 1, size = LIST_SIZE) =>
    call(() => api<Paged<AdminApplicationItem>>(`${BASE}/applications${query({ ...filters, ...paging(page, size) })}`)),
  /** Logged. */
  application: (applicationId: string) => call(() => api<AdminApplicationDetail>(`${BASE}/applications/${enc(applicationId)}`)),

  // ---- Images, memberships
  images: (filters: AdminImageFilters = {}, page = 1, size = LIST_SIZE) =>
    call(() => api<Paged<AdminImageItem>>(`${BASE}/images${query({ ...filters, ...paging(page, size) })}`)),
  memberships: (filters: AdminMembershipFilters = {}, page = 1, size = LIST_SIZE) =>
    call(() => api<Paged<AdminMembershipItem>>(`${BASE}/memberships${query({ ...filters, ...paging(page, size) })}`)),

  // ---- Branches
  branches: () => call(() => api<AdminBranchTree>(`${BASE}/branches`)),
  customBranches: (type?: string, page = 1, size = 50) =>
    call(() => api<Paged<AdminCustomBranch>>(`${BASE}/custom-branches${query({ type, ...paging(page, size) })}`)),

  /** 400 VALIDATION_FAILED / *_TYPE_MISMATCH / INVALID_SLUG, 404 *_NOT_FOUND, 409 BRANCH_SLUG_EXISTS, 409 BRANCH_EXISTS (details existingId, existingKind). Courses of any status move. */
  promoteCustomBranch: (body: PromoteBranchRequest) =>
    call(() => api<PromoteBranchResult>(`${BASE}/custom-branches/promote`, { method: 'POST', body })),

  // ---- Promotions (doc 28)
  promotions: (status?: PromotionStatus, page = 1, size = LIST_SIZE) =>
    call(() => api<Paged<AdminPromotion>>(`${BASE}/promotions${query({ status, ...paging(page, size) })}`)),
  promotion: (promotionId: string) => call(() => api<AdminPromotion>(`${BASE}/promotions/${enc(promotionId)}`)),
  createPromotion: (body: AdminPromotionRequest) => call(() => api<AdminPromotion>(`${BASE}/promotions`, { method: 'POST', body })),
  /** Full replace; `version` is required (409 STALE_VERSION, PROMOTION_ENDED). */
  replacePromotion: (promotionId: string, body: AdminPromotionRequest & { version: number }) =>
    call(() => api<AdminPromotion>(`${BASE}/promotions/${enc(promotionId)}`, { method: 'PUT', body })),
  /** ACTIVE to ENDED (409 PROMOTION_NOT_ACTIVE). */
  endPromotion: (promotionId: string) => call(() => api<AdminPromotion>(`${BASE}/promotions/${enc(promotionId)}/end`, { method: 'POST' })),
  /** Drafts only (409 PROMOTION_NOT_DRAFT). 204. */
  deletePromotion: (promotionId: string) => call(() => api(`${BASE}/promotions/${enc(promotionId)}`, { method: 'DELETE' })),
}

/**
 * Two-factor routes. Enrolment is the admin's own account (`/accounts/{id}/two-factor`, not under /admin, so an admin
 * without two-factor can use it). The secret, the otpauth address and the recovery codes are shown once and never stored here.
 */
export const twoFactorApi = {
  status: (accountId: string) => api<TwoFactorStatus>(`/api/v1/accounts/${enc(accountId)}/two-factor`),
  /** 201. Starting again before the confirm replaces the secret. 409 TWO_FACTOR_ALREADY_ENABLED. */
  startEnrolment: (accountId: string) => api<TwoFactorEnrolment>(`/api/v1/accounts/${enc(accountId)}/two-factor/enrolment`, { method: 'POST' }),
  /** The first 6-digit code. 400 INVALID_TWO_FACTOR_CODE, 409 TWO_FACTOR_NOT_STARTED. */
  confirm: (accountId: string, code: string) =>
    api<TwoFactorConfirmed>(`/api/v1/accounts/${enc(accountId)}/two-factor/confirm`, { method: 'POST', body: { code } }),
  /** The second step of sign-in: the challenge token and a 6-digit code or a recovery code. Public. 401 INVALID_TWO_FACTOR_CODE. */
  verify: (challengeToken: string, code: string) =>
    api<AuthResponse>('/api/v1/auth/2fa/verify', { method: 'POST', body: { challengeToken, code, deviceLabel: DEVICE_LABEL }, auth: false }),
}
