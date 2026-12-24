/**
 * The numbers behind the cards of İstatistikler (the 2026-12-23 mock, docs/mocks/istatistikler-mock.html): the tiles with
 * their change from the period before, the four steps from "Aramada görüldü" to "Kabul edildi", the slices of a donut and
 * the rows of the per-course table. Pure functions; the page decides what to show and says "Yeterli veri yok" otherwise.
 */
import type { FunnelNumbers, FunnelStats, PrivateCount } from '@/api/stats'
import { shownCount } from '@/stats/distribution'

/** The change from the period before: a share for the big numbers, a plain difference for small ones. Null when it means nothing. */
export interface Change {
  /** "+%18", "−%3", "+4", "−1", "0" */
  text: string
  down: boolean
}

const MINUS = '\u2212'

/** Percent change, rounded; null when the period before had nothing (a rise from 0 has no percent). */
export function percentChange(now: number, before: number): Change | null {
  if (before <= 0) return null
  const p = Math.round(((now - before) / before) * 100)
  if (p === 0) return { text: '%0', down: false }
  return { text: p > 0 ? `+%${p}` : `${MINUS}%${-p}`, down: p < 0 }
}

/** Plain difference, for counts that stay small (applications). */
export function countChange(now: number, before: number): Change {
  const d = now - before
  if (d === 0) return { text: '0', down: false }
  return { text: d > 0 ? `+${d}` : `${MINUS}${-d}`, down: d < 0 }
}

export type StepKey = 'impressions' | 'pageViews' | 'applications' | 'accepted'

export interface Step {
  key: StepKey
  count: number
  /** 0 to 100 against the first step; at least 2 so a small step still shows. */
  width: number
  /** Share of the step before that came this far, 0 to 1; null on the first step or when the step before is 0. */
  rate: number | null
}

/** The four steps of the mock: seen in search, page opened, applied, accepted. */
export function steps(f: FunnelNumbers, accepted: number | null): Step[] {
  const list: { key: StepKey; count: number }[] = [
    { key: 'impressions', count: f.impressions },
    { key: 'pageViews', count: f.pageViews },
    { key: 'applications', count: f.applications },
  ]
  if (accepted !== null) list.push({ key: 'accepted', count: accepted })
  const first = list[0]!.count
  return list.map((s, i) => {
    const before = i > 0 ? list[i - 1]!.count : 0
    return {
      key: s.key,
      count: s.count,
      width: first > 0 ? Math.max(s.count > 0 ? 2 : 0, Math.round((s.count / first) * 100)) : 0,
      rate: i === 0 || before === 0 ? null : s.count / before,
    }
  })
}

export interface Slice {
  key: string
  label: string
  count: number
  /** 0 to 1 of the total. */
  share: number
  /** A CSS colour (a Design 3.0 token). */
  color: string
}

/** Slices of a donut from labelled counts; zero counts are left out. */
export function slices(items: { key: string; label: string; count: number; color: string }[]): Slice[] {
  const shown = items.filter((i) => i.count > 0)
  const total = shown.reduce((s, i) => s + i.count, 0)
  return shown.map((i) => ({ ...i, share: total > 0 ? i.count / total : 0 }))
}

/** The status colours of the donut: the same family the status words use elsewhere. */
export const STATUS_COLORS: Record<string, string> = {
  SUBMITTED: 'var(--d3-type-education)',
  IN_REVIEW: 'var(--d3-type-music)',
  TRYOUT_PENDING: 'var(--d3-type-crafts)',
  ACCEPTED: 'var(--d3-type-sports)',
  REJECTED: 'var(--d3-type-art)',
}
export const OTHER_COLOR = 'var(--faint)'

/** Gender as two slices, only when neither number is hidden (fewer than 5 people). */
export function genderSlices(male: PrivateCount, female: PrivateCount, labels: { male: string; female: string }): Slice[] {
  const m = shownCount(male)
  const f = shownCount(female)
  if (m === null || f === null) return []
  return slices([
    { key: 'female', label: labels.female, count: f, color: 'var(--d3-type-education)' },
    { key: 'male', label: labels.male, count: m, color: 'var(--d3-type-crafts)' },
  ])
}

export interface CourseRow {
  courseId: string
  name: string
  /** Page opens; null when the funnel is not part of the plan. */
  views: number | null
  applications: number
  /** Applications per page open, 0 to 1; null without views. */
  rate: number | null
  accepted: number | null
}

/** One row per course that had something in the period, the most viewed (then most applied) first. */
export function courseRows(
  funnel: FunnelStats['courses'] | null,
  overview: { courseId: string; name: string; applications: number; acceptedViaApp: number }[] | null,
): CourseRow[] {
  const byId = new Map<string, CourseRow>()
  for (const c of overview ?? []) {
    byId.set(c.courseId, { courseId: c.courseId, name: c.name, views: null, applications: c.applications, rate: null, accepted: c.acceptedViaApp })
  }
  for (const c of funnel ?? []) {
    const row = byId.get(c.courseId) ?? { courseId: c.courseId, name: c.name, views: null, applications: c.current.applications, rate: null, accepted: null }
    row.views = c.current.pageViews
    if (!overview) row.applications = c.current.applications
    byId.set(c.courseId, row)
  }
  return [...byId.values()]
    .map((r) => ({ ...r, rate: r.views ? r.applications / r.views : null }))
    .filter((r) => (r.views ?? 0) > 0 || r.applications > 0)
    .sort((a, b) => (b.views ?? 0) - (a.views ?? 0) || b.applications - a.applications || a.name.localeCompare(b.name, 'tr'))
}
