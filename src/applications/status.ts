/**
 * Statuses, what each side may do in each status (API doc 19 status machine), the two lists in the address and the
 * steps of one application (Süreç, from the API history). Pure functions.
 */
import { LIST_SIZE } from '@/pageSize'
import type { StatusKind } from '@/components/ui/StatusText.vue'
import type { ApplicationDetail, ApplicationSort, ApplicationStatus, ApplicationStep } from '@/api/types'
import type { AccountApplicationListParams, ProviderApplicationListParams } from '@/api/applications'

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  'SUBMITTED', 'IN_REVIEW', 'TRYOUT_PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'LEFT', 'REMOVED', 'COURSE_DELETED',
]
/** The statuses a filter offers: COURSE_DELETED is never set by the API today (a course with applications cannot be deleted). */
export const FILTER_STATUSES = APPLICATION_STATUSES.filter((s) => s !== 'COURSE_DELETED')
export const APPLICATION_SORTS: ApplicationSort[] = ['NEWEST', 'OLDEST', 'NAME_ASC', 'NAME_DESC', 'STATUS']
export const APPLICATION_PAGE_SIZE = LIST_SIZE

const KINDS: Record<ApplicationStatus, StatusKind> = {
  SUBMITTED: 'submitted',
  IN_REVIEW: 'inReview',
  TRYOUT_PENDING: 'tryout',
  ACCEPTED: 'accepted',
  REJECTED: 'notAccepted',
  WITHDRAWN: 'withdrawn',
  LEFT: 'left',
  REMOVED: 'removed',
  COURSE_DELETED: 'courseGone',
}

/** The StatusText kind (a word with an icon) of an application status. */
export const statusKind = (status: ApplicationStatus): StatusKind => KINDS[status]

const OPEN: ApplicationStatus[] = ['SUBMITTED', 'IN_REVIEW', 'TRYOUT_PENDING']
/** Still waiting for an answer from the kurum. */
export const isOpen = (status: ApplicationStatus): boolean => OPEN.includes(status)

// ---- what the applicant may do ----

export interface UserActions {
  withdraw: boolean
  leave: boolean
}

export const userActions = (status: ApplicationStatus): UserActions => ({ withdraw: isOpen(status), leave: status === 'ACCEPTED' })

/** Health answers can be withdrawn while an active health consent exists: the detail still has a health block. */
export const canWithdrawHealth = (app: Pick<ApplicationDetail, 'health'>): boolean => app.health !== null

// ---- what the kurum may do ----

export interface ProviderActions {
  review: boolean
  tryout: boolean
  accept: boolean
  reject: boolean
  remove: boolean
}

/**
 * The actions that fit a status (docs/tabs/panel-applications.md). A tryout course is accepted only from TRYOUT_PENDING, a course
 * without tryouts straight from SUBMITTED or IN_REVIEW. The API checks every move again (409 INVALID_STATUS_TRANSITION).
 */
export function providerActions(status: ApplicationStatus, tryoutRequired: boolean): ProviderActions {
  const early = status === 'SUBMITTED' || status === 'IN_REVIEW'
  return {
    review: status === 'SUBMITTED',
    tryout: early && tryoutRequired,
    accept: (early && !tryoutRequired) || status === 'TRYOUT_PENDING',
    reject: isOpen(status),
    remove: status === 'ACCEPTED',
  }
}

export const hasProviderActions = (a: ProviderActions): boolean => a.review || a.tryout || a.accept || a.reject || a.remove

// ---- Başvurularım in the address (?status=&page=) ----

const first = (v: unknown): string => (Array.isArray(v) ? String(v[0] ?? '') : typeof v === 'string' ? v : '')
const pageOf = (v: unknown): number => {
  const n = Number(first(v))
  return Number.isInteger(n) && n >= 1 ? n : 1
}

export interface MyFilters {
  status: ApplicationStatus | null
  page: number
}

export function parseMyFilters(query: Record<string, unknown>): MyFilters {
  return { status: FILTER_STATUSES.find((s) => s === first(query.status)) ?? null, page: pageOf(query.page) }
}

/** The address query: defaults and empty values are left out. */
export function myFilterQuery(f: MyFilters, withPage = true): Record<string, string> {
  const q: Record<string, string> = {}
  if (f.status) q.status = f.status
  if (withPage && f.page > 1) q.page = String(f.page)
  return q
}

export const toMyListParams = (f: MyFilters): AccountApplicationListParams => ({
  status: f.status ?? undefined,
  page: f.page - 1,
  size: APPLICATION_PAGE_SIZE,
})

// ---- the kurum's list in the address (?course=&status=&sort=&page=) ----

/** NEW is the unseen list ("Yeni"); ALL has no filter. Everything else is one status. */
export type ProviderStatusFilter = 'NEW' | 'ALL' | ApplicationStatus
export const PROVIDER_STATUS_FILTERS: ProviderStatusFilter[] = ['NEW', 'ALL', ...FILTER_STATUSES]

export interface ProviderFilters {
  course: string
  /** Part of the applicant's name. */
  q: string
  status: ProviderStatusFilter
  sort: ApplicationSort
  page: number
}

/** The new ones are listed oldest first so nobody waits longest; every other list starts with the newest. */
export const defaultSort = (status: ProviderStatusFilter): ApplicationSort => (status === 'NEW' ? 'OLDEST' : 'NEWEST')

/** What a person sees with no filters in the address: every application, newest first; an accepted one stays in view (owner 2026-12-23). */
export const DEFAULT_PROVIDER_STATUS: ProviderStatusFilter = 'ALL'

export function parseProviderFilters(query: Record<string, unknown>): ProviderFilters {
  const status = PROVIDER_STATUS_FILTERS.find((s) => s === first(query.status)) ?? DEFAULT_PROVIDER_STATUS
  return {
    course: first(query.course),
    q: first(query.q).trim(),
    status,
    sort: APPLICATION_SORTS.find((s) => s === first(query.sort)) ?? defaultSort(status),
    page: pageOf(query.page),
  }
}

/** The address query; the default status and the default sort of the chosen status are left out so the address stays short. */
export function providerFilterQuery(f: ProviderFilters, withPage = true): Record<string, string> {
  const q: Record<string, string> = {}
  if (f.course) q.course = f.course
  if (f.q) q.q = f.q
  if (f.status !== DEFAULT_PROVIDER_STATUS) q.status = f.status
  if (f.sort !== defaultSort(f.status)) q.sort = f.sort
  if (withPage && f.page > 1) q.page = String(f.page)
  return q
}

/** Whether the person has narrowed the list to something other than the default view. */
export const isNarrowed = (f: ProviderFilters): boolean => !!f.course || !!f.q || f.status !== DEFAULT_PROVIDER_STATUS

export function toProviderListParams(f: ProviderFilters, withCourse = true): ProviderApplicationListParams {
  return {
    courseId: withCourse && f.course ? f.course : undefined,
    status: f.status === 'NEW' || f.status === 'ALL' ? undefined : f.status,
    unseen: f.status === 'NEW' ? true : undefined,
    q: f.q || undefined,
    sort: f.sort,
    page: f.page - 1,
    size: APPLICATION_PAGE_SIZE,
  }
}

// ---- the steps of one application (Süreç) ----

const ENDED: ApplicationStatus[] = ['REJECTED', 'WITHDRAWN', 'LEFT', 'REMOVED', 'COURSE_DELETED']

/**
 * Every status the application went through with its time, newest first (owner 2026-12-23): the API `history` (doc 19). An older
 * API without it gives the dates it has instead: sent, accepted and the end.
 */
export function steps(app: Pick<ApplicationDetail, 'status' | 'submittedAt' | 'acceptedAt' | 'finalStatusAt' | 'history'>): ApplicationStep[] {
  if (app.history?.length) return [...app.history].sort((a, b) => b.at.localeCompare(a.at))
  const out: ApplicationStep[] = [{ status: 'SUBMITTED', at: app.submittedAt }]
  if (app.acceptedAt) out.push({ status: 'ACCEPTED', at: app.acceptedAt })
  if (app.finalStatusAt && ENDED.includes(app.status)) out.push({ status: app.status, at: app.finalStatusAt })
  return out.sort((a, b) => b.at.localeCompare(a.at))
}
