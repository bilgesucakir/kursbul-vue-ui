import { beforeAll, describe, expect, it } from 'vitest'
import { setLang } from '@/i18n'
import {
  addMonths,
  endOfMonth,
  latestPeriod,
  normalizePeriod,
  periodAllowed,
  periodEnd,
  endMonths, movedEnd, periodWords, startMonths, termRange,
  pickerKind,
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

  it('knows where a period ends', () => {
    expect(periodEnd('MONTHLY', '2026-02-01')).toBe('2026-02-28')
    expect(periodEnd('MONTHLY', '2028-02-01')).toBe('2028-02-29')
    expect(periodEnd('YEARLY', '2026-03-01')).toBe('2027-02-28')
    expect(periodEnd('PER_TERM', '2026-09-14')).toBe('2026-09-14')
    expect(periodEnd('ONE_TIME', null)).toBeNull()
    expect(endOfMonth('2026-12-10')).toBe('2026-12-31')
  })
})

describe('allowed periods', () => {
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

  it('says a term by its months', () => {
    expect(periodWords('PER_TERM', '2026-03-01', null, '2026-05-31')).toBe('Mart – Mayıs 2026')
    expect(periodWords('PER_TERM', '2026-09-01', null, '2027-01-31')).toBe('Eylül 2026 – Ocak 2027')
    expect(periodWords('PER_TERM', '2026-03-01', null, '2026-03-31')).toBe('Mart 2026')
    expect(periodWords('PER_TERM', '2026-03-10', 'Bahar', '2026-05-31')).toBe('Bahar (10 Mart 2026 – 31 Mayıs 2026)')
  })

  it('keeps a term in whole months the API takes', () => {
    const today = '2026-12-27'
    expect(termRange('2026-03-10', '2026-05-02', today)).toEqual({ start: '2026-03-01', end: '2026-05-31' })
    expect(termRange('2026-03-10', '2026-01-31', today)).toEqual({ start: '2026-03-01', end: '2026-03-31' })
    expect(termRange('nonsense', '', today)).toEqual({ start: '2026-12-01', end: '2026-12-31' })
    expect(movedEnd('2026-09-01', '2027-01-31', '2026-10-01')).toBe('2027-02-28')
    expect(startMonths('2020-01-01', today)[0]).toBe('2020-01-01')
    expect(startMonths('2026-12-01', today)).toHaveLength(49)
    expect(endMonths('2026-12-01').at(-1)).toBe('2028-11-30')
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

describe('small helpers', () => {
  it('adds months to the first of the month', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-01')
    expect(addMonths('bad', 1)).toBe('')
  })
})
