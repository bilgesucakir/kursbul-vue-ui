import { describe, expect, it } from 'vitest'
import { announcementItems, byDay, duesItems, eventItems, lessonItems, monthGrid, shiftMonth, weekday } from './courseCalendar'

describe('course calendar', () => {
  it('lays the month out in whole weeks, Monday first', () => {
    const g = monthGrid(2026, 12) // 1 December 2026 is a Tuesday
    expect(g[0]).toBe('2026-11-30')
    expect(g[1]).toBe('2026-12-01')
    expect(g.length % 7).toBe(0)
    expect(g[g.length - 1]).toBe('2027-01-03')
    expect(weekday('2026-12-24')).toBe(4)
  })

  it('moves between months across the year', () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 })
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 })
  })

  it('puts the weekly lessons on their days, inside the course dates', () => {
    const slots = [{ dayOfWeek: 2, startTime: '18:00:00', endTime: '19:30' }]
    const all = lessonItems(slots, 2026, 12, null, null)
    expect(all.map((i) => i.date)).toEqual(['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29'])
    expect(all[0]).toMatchObject({ kind: 'lesson', time: '18:00', endTime: '19:30' })
    expect(lessonItems(slots, 2026, 12, '2026-12-10', '2026-12-25').map((i) => i.date)).toEqual(['2026-12-15', '2026-12-22'])
  })

  it('marks the dues period, cut to the month and wrapping past its end', () => {
    expect(duesItems({ enabled: false, startDay: null, endDay: null }, 2026, 12)).toEqual([])
    const plain = duesItems({ enabled: true, startDay: 1, endDay: 5 }, 2026, 12)
    expect(plain.map((i) => i.dues)).toEqual(['first', 'inside', 'inside', 'inside', 'last'])
    expect(duesItems({ enabled: true, startDay: 28, endDay: 31 }, 2026, 2).map((i) => i.date)).toEqual(['2026-02-28'])
    const wrap = duesItems({ enabled: true, startDay: 30, endDay: 2 }, 2026, 12)
    expect(wrap.map((i) => i.date)).toEqual(['2026-12-01', '2026-12-02', '2026-12-30', '2026-12-31'])
  })

  it('puts announcements and events on their Turkish day and orders a day by time', () => {
    const a = announcementItems([{ id: 'a', title: 'Tatil', createdAt: '2026-12-24T21:30:00Z' } as never])
    expect(a[0]).toMatchObject({ date: '2026-12-25', time: '00:30' })
    const e = eventItems([{ id: 'e', title: 'Turnuva', startsAt: '2026-12-25T13:00:00Z', endsAt: '2026-12-25T17:00:00Z', place: 'Park' } as never])
    expect(e[0]).toMatchObject({ date: '2026-12-25', time: '16:00', endTime: '20:00', place: 'Park' })
    const day = byDay([...e, ...a, ...duesItems({ enabled: true, startDay: 25, endDay: 25 }, 2026, 12)]).get('2026-12-25') ?? []
    expect(day.map((i) => i.kind)).toEqual(['dues', 'announcement', 'event'])
  })
})
