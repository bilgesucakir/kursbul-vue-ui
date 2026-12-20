import { describe, expect, it } from 'vitest'
import { addDays, addWeeks, daysOfWeek, isBetween, isIsoDate, istanbulDay, istanbulTime, istanbulToday, mondayOf, weekdayOf } from './week'

describe('week maths', () => {
  it('finds the weekday (1 Monday to 7 Sunday)', () => {
    expect(weekdayOf('2026-12-14')).toBe(1)
    expect(weekdayOf('2026-12-20')).toBe(7)
    expect(weekdayOf('2026-12-16')).toBe(3)
  })

  it('moves to the Monday of the week, also for a Monday and a Sunday', () => {
    expect(mondayOf('2026-12-16')).toBe('2026-12-14')
    expect(mondayOf('2026-12-14')).toBe('2026-12-14')
    expect(mondayOf('2026-12-20')).toBe('2026-12-14')
    expect(mondayOf('2027-01-01')).toBe('2026-12-28')
  })

  it('adds days and weeks across month, year and leap-year edges', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addWeeks('2026-12-14', 1)).toBe('2026-12-21')
    expect(addWeeks('2026-12-14', -2)).toBe('2026-11-30')
  })

  it('lists the seven days of a week, Monday first', () => {
    const days = daysOfWeek('2026-12-17')
    expect(days).toHaveLength(7)
    expect(days[0]).toBe('2026-12-14')
    expect(days[6]).toBe('2026-12-20')
  })

  it('reads today and an instant in Istanbul time', () => {
    // 21:30 UTC is already the next day in Istanbul (UTC+3)
    expect(istanbulToday(new Date('2026-12-15T21:30:00Z'))).toBe('2026-12-16')
    expect(istanbulDay('2026-12-15T20:59:00Z')).toBe('2026-12-15')
    expect(istanbulDay('nonsense')).toBe('')
    expect(istanbulTime('2026-12-15T11:00:00Z')).toBe('14:00')
    expect(istanbulTime('2026-12-15T21:05:00Z')).toBe('00:05')
  })

  it('checks a date and a range with open ends', () => {
    expect(isIsoDate('2026-12-14')).toBe(true)
    expect(isIsoDate('2026-02-30')).toBe(false)
    expect(isIsoDate('x')).toBe(false)
    expect(isBetween('2026-12-14', null, null)).toBe(true)
    expect(isBetween('2026-12-14', '2026-12-14', '2026-12-14')).toBe(true)
    expect(isBetween('2026-12-13', '2026-12-14', null)).toBe(false)
    expect(isBetween('2026-12-15', null, '2026-12-14')).toBe(false)
  })
})
