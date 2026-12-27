import { describe, expect, it } from 'vitest'
import {
  addDays,
  checkHeldAt,
  fromHeldAt,
  inclusiveDays,
  isoWeekday,
  latestLesson,
  lessonsOfWeek,
  mondayOf,
  shortTime,
  toHeldAt,
  turkishNow,
} from './attendanceTime'

describe('Turkish date and time to the instant (UTC+3 all year)', () => {
  it('subtracts three hours', () => {
    expect(toHeldAt('2026-03-10', '15:30')).toBe('2026-03-10T12:30:00Z')
    expect(toHeldAt('2026-03-10', '15:30:15')).toBe('2026-03-10T12:30:15Z')
  })

  it('goes back a day for a time after midnight, and over a year end', () => {
    expect(toHeldAt('2026-03-10', '01:15')).toBe('2026-03-09T22:15:00Z')
    expect(toHeldAt('2027-01-01', '02:00')).toBe('2026-12-31T23:00:00Z')
  })

  it('has no daylight saving: summer and winter differ by nothing', () => {
    expect(toHeldAt('2026-07-01', '12:00')).toBe('2026-07-01T09:00:00Z')
    expect(toHeldAt('2026-12-01', '12:00')).toBe('2026-12-01T09:00:00Z')
  })

  it('refuses what is not a real date or time', () => {
    expect(toHeldAt('2026-02-31', '10:00')).toBeNull()
    expect(toHeldAt('2026-03-10', '25:00')).toBeNull()
    expect(toHeldAt('2026-03-10', '10:61')).toBeNull()
    expect(toHeldAt('', '10:00')).toBeNull()
    expect(toHeldAt('10.03.2026', '10:00')).toBeNull()
  })
})

describe('the instant on the Turkish clock', () => {
  it('adds three hours and keeps the seconds only when they are not zero', () => {
    expect(fromHeldAt('2026-03-10T12:30:00Z')).toEqual({ date: '2026-03-10', time: '15:30' })
    expect(fromHeldAt('2026-03-10T12:30:15Z')).toEqual({ date: '2026-03-10', time: '15:30:15' })
  })

  it('moves into the next Turkish day late in the evening UTC', () => {
    expect(fromHeldAt('2026-03-10T21:30:00Z')).toEqual({ date: '2026-03-11', time: '00:30' })
    expect(fromHeldAt('2026-12-31T21:00:00Z')).toEqual({ date: '2027-01-01', time: '00:00' })
  })

  it('reads an instant with an offset', () => {
    expect(fromHeldAt('2026-03-10T15:30:00+03:00')).toEqual({ date: '2026-03-10', time: '15:30' })
  })

  it('is the inverse of toHeldAt', () => {
    for (const [d, tm] of [['2026-03-10', '15:30'], ['2026-03-10', '00:00'], ['2026-12-31', '23:59:59'], ['2026-07-04', '03:05:09']] as const) {
      expect(fromHeldAt(toHeldAt(d, tm)!)).toEqual({ date: d, time: tm })
    }
    expect(fromHeldAt('not a date')).toBeNull()
  })

  it('reads now to the minute', () => {
    expect(turkishNow(new Date('2026-03-10T21:30:45Z'))).toEqual({ date: '2026-03-11', time: '00:30' })
  })

  it('shortens the API time', () => {
    expect(shortTime('15:30:00')).toBe('15:30')
    expect(shortTime('15:30:15')).toBe('15:30:15')
    expect(shortTime('15:30')).toBe('15:30')
  })
})

describe('the one day into the future rule', () => {
  const now = new Date('2026-03-10T12:00:00Z') // 15:00 in Turkey

  it('allows now, the past and exactly one day ahead', () => {
    expect(checkHeldAt('2026-03-10', '15:00', now)).toBeNull()
    expect(checkHeldAt('2020-01-01', '09:00', now)).toBeNull()
    expect(checkHeldAt('2026-03-11', '15:00', now)).toBeNull()
  })

  it('refuses more than one day ahead', () => {
    expect(checkHeldAt('2026-03-11', '15:01', now)).toBe('future')
    expect(checkHeldAt('2026-04-01', '10:00', now)).toBe('future')
  })

  it('refuses the year 2000 and before, empty and impossible values', () => {
    expect(checkHeldAt('1999-12-31', '12:00', now)).toBe('past')
    expect(checkHeldAt('2000-01-01', '03:00', now)).toBe('past') // 00:00 UTC exactly: "after" 2000-01-01 is needed
    expect(checkHeldAt('2000-01-01', '03:01', now)).toBeNull()
    expect(checkHeldAt('', '12:00', now)).toBe('required')
    expect(checkHeldAt('2026-03-10', '', now)).toBe('required')
    expect(checkHeldAt('2026-02-31', '12:00', now)).toBe('invalid')
  })
})

describe('days', () => {
  it('adds and counts days', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('nope', 1)).toBe('')
    expect(inclusiveDays('2026-03-01', '2026-03-01')).toBe(1)
    expect(inclusiveDays('2026-01-01', '2026-12-31')).toBe(365)
    expect(inclusiveDays('2028-01-01', '2028-12-31')).toBe(366)
    expect(inclusiveDays('2026-03-02', '2026-03-01')).toBe(0)
    expect(inclusiveDays('x', '2026-03-01')).toBeNull()
  })

  it('numbers the weekday like the schedule slots (1 = Monday)', () => {
    expect(isoWeekday('2026-03-09')).toBe(1)
    expect(isoWeekday('2026-03-10')).toBe(2)
    expect(isoWeekday('2026-03-15')).toBe(7)
  })
})

describe('the lessons to pick from', () => {
  const slot = (dayOfWeek: number, startTime: string) => ({ dayOfWeek, startTime, endTime: '20:00:00' })
  const now = new Date('2026-03-10T12:00:00Z') // Tuesday 15:00 in Turkey
  const open = { start: null, end: null }
  const words = (l: { date: string; time: string } | null) => l && `${l.date} ${l.time}`

  it('finds the Monday of a week', () => {
    expect([mondayOf('2026-03-09'), mondayOf('2026-03-15'), mondayOf('2026-03-01')]).toEqual(['2026-03-09', '2026-03-09', '2026-02-23'])
  })

  it('lists a week in order and marks what has not started', () => {
    const got = lessonsOfWeek([slot(3, '17:30'), slot(2, '19:00:00'), slot(2, '15:00'), slot(1, '18:00')], '2026-03-09', open, now)
    expect(got.map((l) => [words(l), l.started])).toEqual([
      ['2026-03-09 18:00', true], ['2026-03-10 15:00', true], ['2026-03-10 19:00', false], ['2026-03-11 17:30', false],
    ])
    expect(got[0]!.endTime).toBe('20:00')
  })

  it('leaves out days before the course started or after it ended', () => {
    const slots = [slot(1, '18:00'), slot(3, '18:00'), slot(5, '18:00')]
    expect(lessonsOfWeek(slots, '2026-03-02', { start: '2026-03-03', end: '2026-03-05' }, now).map(words)).toEqual(['2026-03-04 18:00'])
  })

  it('starts at the last lesson that has begun, also in the week before or after the course ended', () => {
    expect(words(latestLesson([slot(1, '18:00'), slot(2, '19:00')], open, now))).toBe('2026-03-09 18:00')
    expect(words(latestLesson([slot(5, '17:00')], open, now))).toBe('2026-03-06 17:00')
    expect(words(latestLesson([slot(1, '18:00')], { start: null, end: '2026-02-04' }, now))).toBe('2026-02-02 18:00')
    expect(latestLesson([slot(1, '18:00')], { start: '2026-04-01', end: null }, now)).toBeNull()
    expect(latestLesson([], open, now)).toBeNull()
  })
})
