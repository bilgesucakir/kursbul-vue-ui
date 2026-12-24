/** The period and course filter of the stats page, kept in the address (?period=90&course=...). */
import { addDays } from '@/panel/attendanceTime'

export const PERIOD_KEYS = ['7', '30', '90', '365'] as const // the four chips of the 2026-12-23 mock
export type PeriodKey = (typeof PERIOD_KEYS)[number]
export const DEFAULT_PERIOD: PeriodKey = '30'

const first = (v: unknown): string => {
  const s = Array.isArray(v) ? v[0] : v
  return typeof s === 'string' ? s : ''
}

/** An unknown value in the address falls back to the default. */
export function parsePeriod(v: unknown): PeriodKey {
  return PERIOD_KEYS.find((k) => k === first(v)) ?? DEFAULT_PERIOD
}

/** A course id from the address. Only the shape of an id is accepted; the API checks that it is the kurum's own. */
export function parseCourse(v: unknown): string {
  const s = first(v)
  return /^[0-9a-fA-F-]{36}$/.test(s) ? s : ''
}

/** The last `key` days up to and including today ("yyyy-MM-dd"). The API allows 400 days at most. */
export function periodRange(key: PeriodKey, today: string): { from: string; to: string } {
  return { from: addDays(today, -(Number(key) - 1)), to: today }
}

/** Long periods are summed by month so the chart keeps a readable number of bars. */
export const granularityFor = (key: PeriodKey): 'WEEK' | 'MONTH' => (Number(key) >= 180 ? 'MONTH' : 'WEEK')

/** The address query; the defaults are left out so the address stays short. */
export function statsQuery(period: PeriodKey, course: string): Record<string, string> {
  const q: Record<string, string> = {}
  if (period !== DEFAULT_PERIOD) q.period = period
  if (course) q.course = course
  return q
}
