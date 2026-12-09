import type { FunnelNumbers } from '@/api/stats'

export type FunnelKey = 'impressions' | 'pageViews' | 'applyStarts' | 'applications'
export const FUNNEL_KEYS: FunnelKey[] = ['impressions', 'pageViews', 'applyStarts', 'applications']

export interface FunnelStep {
  key: FunnelKey
  count: number
  /** Bar length, 0 to 100, against the biggest step. */
  width: number
  /** This step as a share of the step before it (null for the first, or when the step before is 0). Can pass 1: the steps are counted separately. */
  rate: number | null
}

/** The four steps of the funnel with bar widths and the step-to-step rate. */
export function funnelSteps(n: FunnelNumbers): FunnelStep[] {
  const max = Math.max(...FUNNEL_KEYS.map((k) => n[k]), 0)
  return FUNNEL_KEYS.map((key, i) => {
    const count = n[key]
    const before = i === 0 ? null : n[FUNNEL_KEYS[i - 1]!]
    return {
      key,
      count,
      width: max > 0 ? Math.min(100, Math.round((count / max) * 100)) : 0,
      rate: before && before > 0 ? count / before : null,
    }
  })
}

/** True when nothing happened at all in the period. */
export const funnelIsEmpty = (n: FunnelNumbers): boolean => FUNNEL_KEYS.every((k) => n[k] === 0)
