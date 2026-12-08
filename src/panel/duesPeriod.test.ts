import { beforeAll, describe, expect, it } from 'vitest'
import { setLang } from '@/i18n'
import {
  addMonths,
  addPeriod,
  buildPeriods,
  canStep,
  defaultPeriod,
  endOfMonth,
  latestPeriod,
  mergePeriods,
  MAX_PERIODS,
  monthParts,
  normalizePeriod,
  periodAllowed,
  periodEnd,
  periodWords,
  pickerKind,
  stepPeriod,
} from './duesPeriod'

beforeAll(() => setLang('tr'))

describe('period keys', () => {
  it('maps a chosen day to the key of each billing period', () => {
    expect(normalizePeriod('MONTHLY', '2026-12-17')).toBe('2026-12-01')
    expect(normalizePeriod('YEARLY', '2026-03-20')).toBe('2026-03-01')
    expect(normalizePeriod('PER_TERM', '2026-09-14')).toBe('2026-09-14')
    expect(normalizePeriod('PER_SESSION', '2026-09-14')).toBe('2026-09-14')
    expect(normalizePeriod('ONE_TIME', '2026-09-14')).toBeNull()
    expect(normalizePeriod('MONTHLY', 'nonsense')).toBeNull()
    expect(normalizePeriod('PER_SESSION', '2026-02-31')).toBeNull()
  })

  it('picks the input for each billing period', () => {
    expect(pickerKind('MONTHLY')).toBe('month')
    expect(pickerKind('YEARLY')).toBe('year')
    expect(pickerKind('PER_TERM')).toBe('date')
    expect(pickerKind('PER_SESSION')).toBe('date')
    expect(pickerKind('ONE_TIME')).toBe('none')
    expect(pickerKind(null)).toBe('none')
  })

  it('has a default period that holds today', () => {
    expect(defaultPeriod('MONTHLY', '2026-12-08')).toBe('2026-12-01')
    expect(defaultPeriod('PER_SESSION', '2026-12-08')).toBe('2026-12-08')
    expect(defaultPeriod('ONE_TIME', '2026-12-08')).toBeNull()
  })

  it('knows where a period ends', () => {
    expect(periodEnd('MONTHLY', '2026-02-01')).toBe('2026-02-28')
    expect(periodEnd('MONTHLY', '2028-02-01')).toBe('2028-02-29')
    expect(periodEnd('YEARLY', '2026-03-01')).toBe('2027-02-28')
    expect(periodEnd('PER_TERM', '2026-09-14')).toBe('2026-09-14')
    expect(periodEnd('ONE_TIME', null)).toBeNull()
    expect(endOfMonth('2026-12-10')).toBe('2026-12-31')
  })
})

describe('next and previous period', () => {
  it('steps a month and crosses the year', () => {
    expect(stepPeriod('MONTHLY', '2026-12-01', 1)).toBe('2027-01-01')
    expect(stepPeriod('MONTHLY', '2026-01-01', -1)).toBe('2025-12-01')
  })

  it('steps twelve months for a year and not at all for the others', () => {
    expect(stepPeriod('YEARLY', '2026-03-01', 1)).toBe('2027-03-01')
    expect(stepPeriod('YEARLY', '2026-03-01', -1)).toBe('2025-03-01')
    expect(stepPeriod('PER_TERM', '2026-09-14', 1)).toBeNull()
    expect(canStep('MONTHLY')).toBe(true)
    expect(canStep('PER_SESSION')).toBe(false)
  })

  it('refuses periods the API refuses', () => {
    expect(latestPeriod('2026-12-08')).toBe('2028-12-08')
    expect(periodAllowed('MONTHLY', '2028-12-01', '2026-12-08')).toBe(true)
    expect(periodAllowed('MONTHLY', '2029-01-01', '2026-12-08')).toBe(false)
    expect(periodAllowed('MONTHLY', '1999-12-01', '2026-12-08')).toBe(false)
    expect(periodAllowed('ONE_TIME', '', '2026-12-08')).toBe(true)
  })
})

describe('periods in words', () => {
  it('uses Turkish month names', () => {
    expect(periodWords('MONTHLY', '2026-12-01')).toBe('Aralık 2026')
    expect(periodWords('MONTHLY', '2026-03-01')).toBe('Mart 2026')
    expect(periodWords('MONTHLY', '2026-08-01')).toBe('Ağustos 2026')
  })

  it('says the twelve months of a year', () => {
    expect(periodWords('YEARLY', '2026-03-01')).toBe('Mart 2026 - Şubat 2027')
    expect(periodWords('YEARLY', '2026-01-01')).toBe('Ocak 2026 - Aralık 2026')
  })

  it('says a term with its label, or only the date', () => {
    expect(periodWords('PER_TERM', '2026-09-14', 'Güz dönemi')).toBe('Güz dönemi (14 Eylül 2026)')
    expect(periodWords('PER_TERM', '2026-09-14', '  ')).toBe('14 Eylül 2026')
    expect(periodWords('PER_TERM', '2026-09-14', null)).toBe('14 Eylül 2026')
    expect(periodWords('PER_SESSION', '2026-09-14', 'ignored')).toBe('14 Eylül 2026')
  })

  it('shows ONE_TIME, null or the stored 2000-01-01, as Tek seferlik', () => {
    expect(periodWords('ONE_TIME', null)).toBe('Tek seferlik')
    expect(periodWords('ONE_TIME', '2000-01-01')).toBe('Tek seferlik')
  })

  it('speaks English when asked to', () => {
    setLang('en')
    expect(periodWords('MONTHLY', '2026-12-01')).toBe('December 2026')
    expect(periodWords('ONE_TIME', null)).toBe('One time')
    setLang('tr')
  })
})

describe('several periods of one student', () => {
  it('builds consecutive months and years', () => {
    expect(buildPeriods('MONTHLY', '2026-11-15', 3)).toEqual(['2026-11-01', '2026-12-01', '2027-01-01'])
    expect(buildPeriods('YEARLY', '2026-03-01', 2)).toEqual(['2026-03-01', '2027-03-01'])
  })

  it('has no consecutive periods for terms and lessons, and none for ONE_TIME', () => {
    expect(buildPeriods('PER_SESSION', '2026-09-14', 5)).toEqual(['2026-09-14'])
    expect(buildPeriods('ONE_TIME', '2026-09-14', 5)).toEqual([])
    expect(buildPeriods('MONTHLY', '2026-09-14', 0)).toEqual([])
  })

  it('stops at 36', () => {
    expect(buildPeriods('MONTHLY', '2026-01-01', 99)).toHaveLength(MAX_PERIODS)
  })

  it('adds a period without duplicates, oldest first, and says when the list is full', () => {
    let r = addPeriod('MONTHLY', [], '2026-12-20')
    r = addPeriod('MONTHLY', r.list, '2026-10-02')
    r = addPeriod('MONTHLY', r.list, '2026-12-01')
    expect(r.list).toEqual(['2026-10-01', '2026-12-01'])
    const full = buildPeriods('MONTHLY', '2026-01-01', 36)
    const more = addPeriod('MONTHLY', full, '2030-01-01')
    expect(more.full).toBe(true)
    expect(more.list).toHaveLength(36)
  })

  it('merges a built run into a list', () => {
    const r = mergePeriods('MONTHLY', ['2026-12-01'], buildPeriods('MONTHLY', '2026-11-01', 3))
    expect(r.list).toEqual(['2026-11-01', '2026-12-01', '2027-01-01'])
    expect(r.full).toBe(false)
  })
})

describe('small helpers', () => {
  it('adds months to the first of the month and reads parts', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-01')
    expect(addMonths('bad', 1)).toBe('')
    expect(monthParts('2026-12-01')).toEqual({ year: 2026, month: 12 })
  })
})
