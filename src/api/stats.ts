/**
 * Provider statistics (API doc 22, `GET /providers/{providerId}/stats/...`). OWNER and STAFF of the provider only.
 * Counts that describe people come as `PrivateCount` / `PrivateBucket`: a hidden one has `suppressed: true` and a null
 * count (fewer than 5 people, doc 10). Nothing here holds a name, an id of a person or a birth date.
 */
import { api } from './client'
import { downloadFile } from './download'

const enc = encodeURIComponent

export interface StatsPeriod {
  from: string
  to: string
}

export interface PrivateCount {
  count: number | null
  suppressed: boolean
}

/** An ordered range (age band, grade): `to` is null for the open end ("18+"). */
export interface PrivateBucket {
  from: number
  to: number | null
  count: number | null
  suppressed: boolean
}

export interface FunnelNumbers {
  impressions: number
  pageViews: number
  contactTaps: number
  applyStarts: number
  applications: number
}

export interface FunnelSeriesPoint {
  /** The Monday of the week (or the first of the month). */
  bucketStart: string
  numbers: FunnelNumbers
}

export interface FunnelStats {
  period: StatsPeriod
  previousPeriod: StatsPeriod
  granularity: 'WEEK' | 'MONTH'
  /** One row per published or archived course: this period and the one before. */
  courses: { courseId: string; name: string; current: FunnelNumbers; previous: FunnelNumbers }[]
  total: FunnelNumbers
  previousTotal: FunnelNumbers
  series: FunnelSeriesPoint[]
}

/** `overview`: a row per course (not gated by the plan). Only the fields the page reads are listed. */
export interface OverviewStats {
  period: StatsPeriod
  courses: { courseId: string; name: string; type: string; applications: number; acceptedViaApp: number }[]
}

export interface ApplicationStatsSummary {
  applications: number
  /** Current status of the applications submitted in the period, keyed by the ApplicationStatus name. */
  byStatus: Record<string, number>
  acceptedEver: number
  rejected: number
  /** 0 to 1, null when nothing was decided yet. */
  acceptanceRate: number | null
  rejectionReasons: Record<string, number>
}

export interface ApplicationStats {
  period: StatsPeriod
  total: ApplicationStatsSummary
}

export interface Distribution {
  total: PrivateCount
  buckets: PrivateBucket[]
}

export interface WhoApplies {
  period: StatsPeriod
  ageDistribution: Distribution | null
  gradeDistribution: Distribution | null // null when no course is Eğitim
  genderSplit: { total: PrivateCount; male: PrivateCount; female: PrivateCount } | null
  supportNeeds: { applicants: PrivateCount; withSupportNeeds: PrivateCount }
}

export interface DemandStats {
  period: StatsPeriod
  districts: { id: number; name: string; cityName: string }[]
  topBranches: { branchId: number; name: string; searches: PrivateCount }[]
  ageBands: { ageBand: string; searches: PrivateCount }[]
  unmetDemand: {
    branchId: number
    branchName: string
    districtId: number
    districtName: string
    searches: PrivateCount
    zeroResultSearches: PrivateCount
    averageResults: number | null
  }[]
  /** Seven entries, Monday first (`dayOfWeek` 1 to 7). */
  peakDays: { dayOfWeek: number; searches: PrivateCount }[]
  accessibility: { searchesWithDisabilityFilter: PrivateCount; sharePercent: number | null }
}

export interface StatsQuery {
  from: string
  to: string
  /** One course of this provider (not on demand). */
  courseId?: string
}

function query(q: StatsQuery, extra: Record<string, string> = {}, withCourse = true): string {
  const p = new URLSearchParams({ from: q.from, to: q.to })
  if (withCourse && q.courseId) p.set('courseId', q.courseId)
  for (const [k, v] of Object.entries(extra)) p.set(k, v)
  return p.toString()
}

const base = (providerId: string) => `/api/v1/providers/${enc(providerId)}/stats`

export const statsApi = {
  overview: (providerId: string, q: StatsQuery) => api<OverviewStats>(`${base(providerId)}/overview?${query(q)}`),
  /** Needs the STATS_FUNNEL feature: 403 PLAN_FEATURE_NOT_INCLUDED once plans are enforced. */
  funnel: (providerId: string, q: StatsQuery, granularity: 'WEEK' | 'MONTH' = 'WEEK') =>
    api<FunnelStats>(`${base(providerId)}/funnel?${query(q, { granularity })}`),
  applications: (providerId: string, q: StatsQuery) => api<ApplicationStats>(`${base(providerId)}/applications?${query(q)}`),
  whoApplies: (providerId: string, q: StatsQuery) => api<WhoApplies>(`${base(providerId)}/who-applies?${query(q)}`),
  /** Needs STATS_DEMAND_INSIGHTS; has no course filter. */
  demand: (providerId: string, q: StatsQuery) => api<DemandStats>(`${base(providerId)}/demand?${query(q, {}, false)}`),
  /** Downloads the .xlsx of the period (every course, counts only, no person) and returns the file name. 400 EXPORT_RANGE_INVALID, 429. */
  export: (providerId: string, q: StatsQuery) =>
    downloadFile(`/api/v1/providers/${enc(providerId)}/exports/stats.xlsx?${query(q, {}, false)}`, 'istatistikler.xlsx'),
  /** The summary report of the period as .pdf (every course, no person); plan feature REPORT_PDF. Same errors as the Excel. */
  summary: (providerId: string, q: StatsQuery) =>
    downloadFile(`/api/v1/providers/${enc(providerId)}/exports/summary.pdf?${query(q, {}, false)}`, 'ozet-rapor.pdf'),
}
