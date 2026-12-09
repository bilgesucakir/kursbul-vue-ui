import { describe, expect, it } from 'vitest'
import { setLang } from '@/i18n'
import { barWidths, bucketRange, countRows, distributionRows, nothingToShow } from './distribution'
import { formatPercent } from './format'
import { funnelIsEmpty, funnelSteps } from './funnel'
import { DEFAULT_PERIOD, granularityFor, parseCourse, parsePeriod, periodRange, statsQuery } from './period'
import { applicationPoints, layoutBars } from './series'

setLang('tr')

describe('period', () => {
  it('falls back to 30 days for anything unknown', () => {
    expect(parsePeriod(undefined)).toBe(DEFAULT_PERIOD)
    expect(parsePeriod('999')).toBe('30')
    expect(parsePeriod(['90', '7'])).toBe('90')
  })
  it('counts today as the last day', () => {
    expect(periodRange('7', '2026-12-09')).toEqual({ from: '2026-12-03', to: '2026-12-09' })
    expect(periodRange('30', '2026-12-09').from).toBe('2026-11-10')
  })
  it('keeps defaults out of the address and accepts only id-shaped courses', () => {
    expect(statsQuery('30', '')).toEqual({})
    const id = '123e4567-e89b-12d3-a456-426614174000'
    expect(statsQuery('90', id)).toEqual({ period: '90', course: id })
    expect(parseCourse('x')).toBe('')
    expect(parseCourse(id)).toBe(id)
  })
  it('sums long periods by month', () => {
    expect(granularityFor('90')).toBe('WEEK')
    expect(granularityFor('365')).toBe('MONTH')
  })
})

describe('funnel', () => {
  const n = { impressions: 1000, pageViews: 250, contactTaps: 5, applyStarts: 50, applications: 25 }
  it('gives widths and the share of the step before', () => {
    const s = funnelSteps(n)
    expect(s.map((x) => x.width)).toEqual([100, 25, 5, 3])
    expect(s[0]!.rate).toBeNull()
    expect(s[1]!.rate).toBe(0.25)
    expect(s[3]!.rate).toBe(0.5)
  })
  it('has no rate after a zero step and no bar when all are zero', () => {
    const z = { impressions: 0, pageViews: 0, contactTaps: 0, applyStarts: 0, applications: 0 }
    expect(funnelSteps(z).every((x) => x.width === 0 && x.rate === null)).toBe(true)
    expect(funnelIsEmpty(z)).toBe(true)
    expect(funnelIsEmpty(n)).toBe(false)
  })
  it('formats a share in Turkish', () => {
    expect(formatPercent(0.125)).toBe('%12,5')
  })
})

describe('series', () => {
  it('orders the weeks and reads applications', () => {
    const pts = applicationPoints([
      { bucketStart: '2026-12-07', numbers: { impressions: 0, pageViews: 0, contactTaps: 0, applyStarts: 0, applications: 3 } },
      { bucketStart: '2026-11-30', numbers: { impressions: 0, pageViews: 0, contactTaps: 0, applyStarts: 0, applications: 1 } },
    ])
    expect(pts).toEqual([{ start: '2026-11-30', value: 1 }, { start: '2026-12-07', value: 3 }])
  })
  it('lays bars out inside the box; zero has no height', () => {
    const bars = layoutBars([{ start: 'a', value: 0 }, { start: 'b', value: 4 }], 600, 100)
    expect(bars[0]!.h).toBe(0)
    expect(bars[1]!.h).toBe(100)
    expect(bars[1]!.y).toBe(0)
    expect(layoutBars([], 600, 100)).toEqual([])
  })
})

describe('distribution', () => {
  it('labels ranges', () => {
    expect(bucketRange({ from: 6, to: 9 })).toBe('6–9')
    expect(bucketRange({ from: 18, to: null })).toBe('18+')
    expect(bucketRange({ from: 7, to: 7 })).toBe('7')
  })
  it('keeps hidden buckets hidden and without a number', () => {
    const rows = distributionRows(
      { total: { count: 17, suppressed: false }, buckets: [{ from: 6, to: 9, count: 12, suppressed: false }, { from: 10, to: null, count: null, suppressed: true }] },
      (r) => r,
    )
    expect(rows.map((r) => [r.label, r.value, r.hidden])).toEqual([['6–9', 12, false], ['10+', null, true]])
    expect(barWidths(rows)).toEqual([100, 0])
    expect(nothingToShow(rows)).toBe(false)
  })
  it('a suppressed count is hidden even if a number came along', () => {
    const rows = countRows([{ key: 'a', label: 'A', count: { count: 3, suppressed: true } }])
    expect(rows[0]!.hidden).toBe(true)
    expect(rows[0]!.value).toBeNull()
    expect(nothingToShow(rows)).toBe(true)
  })
})
