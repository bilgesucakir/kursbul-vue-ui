/**
 * What each paid plan includes (API doc 27, "Plans and entitlements"). The membership answer only lists the entitlements of the
 * caller's own plan, so the comparison of Başlangıç and Profesyonel is this small static list. FEATURED_PLACEMENT is left out
 * (a placeholder in the doc, nothing uses it). Change it together with doc 27.
 */
export type PlanValue = boolean | { limit: number | null } | 'onlyOwner' | 'several'

export interface PlanFeature {
  key: string
  starter: PlanValue
  pro: PlanValue
}

export const PLAN_FEATURES: PlanFeature[] = [
  { key: 'MAX_MANAGERS', starter: 'onlyOwner', pro: 'several' },
  { key: 'MAX_COURSES', starter: { limit: 10 }, pro: { limit: null } },
  { key: 'MAX_LOCATIONS', starter: { limit: 2 }, pro: { limit: null } },
  { key: 'STATS_FUNNEL', starter: false, pro: true },
  { key: 'STATS_DEMAND_INSIGHTS', starter: false, pro: true },
  { key: 'REPORT_PDF', starter: false, pro: true },
  { key: 'EXPORT_EXCEL', starter: true, pro: true },
  { key: 'COURSE_SPACE_EVENTS', starter: false, pro: true },
  { key: 'STUDENT_MANAGEMENT', starter: false, pro: true },
  { key: 'ATTENDANCE', starter: false, pro: true },
  { key: 'DUES', starter: false, pro: true },
  { key: 'EQUIPMENT', starter: false, pro: true },
]
