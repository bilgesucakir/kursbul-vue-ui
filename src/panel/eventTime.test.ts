import { describe, expect, it } from 'vitest'
import { setLang } from '@/i18n'
import { endsBeforeStart, eventRange, fromInstant, toInstant, turkishDayOf } from './eventTime'
import { checkEvent, emptyEvent, eventRequest, remaining } from './spaceForm'

setLang('tr')

describe('event times (Europe/Istanbul, UTC+3 all year)', () => {
  it('turns a Turkish day and time into an instant, in winter and in summer', () => {
    expect(toInstant('2026-12-10', '18:30')).toBe('2026-12-10T15:30:00Z')
    expect(toInstant('2026-07-01', '00:15')).toBe('2026-06-30T21:15:00Z')
  })
  it('refuses what is not a real day or time', () => {
    expect(toInstant('2026-02-31', '10:00')).toBeNull()
    expect(toInstant('2026-12-10', '25:00')).toBeNull()
    expect(toInstant('', '10:00')).toBeNull()
  })
  it('reads an instant back as Turkish day and time', () => {
    expect(fromInstant('2026-12-10T15:30:00Z')).toEqual({ date: '2026-12-10', time: '18:30' })
    expect(fromInstant('2026-12-10T22:30:00Z')).toEqual({ date: '2026-12-11', time: '01:30' })
    expect(fromInstant('nonsense')).toBeNull()
  })
  it('knows when the end is before the start; equal is fine', () => {
    expect(endsBeforeStart('2026-12-10', '18:00', '2026-12-10', '17:30')).toBe(true)
    expect(endsBeforeStart('2026-12-10', '18:00', '2026-12-10', '18:00')).toBe(false)
    expect(endsBeforeStart('2026-12-10', '18:00', '2026-12-11', '09:00')).toBe(false)
  })
  it('writes the range in words', () => {
    expect(eventRange('2026-12-10T15:30:00Z', null)).toBe('10 Aralık 2026 18:30')
    expect(eventRange('2026-12-10T15:30:00Z', '2026-12-10T16:30:00Z')).toBe('10 Aralık 2026 18:30 – 19:30')
    expect(eventRange('2026-12-10T15:30:00Z', '2026-12-11T06:00:00Z')).toBe('10 Aralık 2026 18:30 – 11 Aralık 2026 09:00')
    expect(turkishDayOf('2026-12-10T22:30:00Z')).toBe('11 Aralık 2026')
  })
})

describe('event form checks', () => {
  const ok = { ...emptyEvent(), title: ' Gösteri ', startDate: '2026-12-10', startTime: '18:00' }
  it('accepts a title and a start and builds the request', () => {
    expect(checkEvent(ok)).toEqual({})
    expect(eventRequest(ok)).toEqual({ title: 'Gösteri', startsAt: '2026-12-10T15:00:00Z', endsAt: null, place: null, description: null, linkUrl: null })
  })
  it('asks for title and start, a whole end, an end not before the start, and an http or https link', () => {
    expect(checkEvent(emptyEvent())).toEqual({ title: 'required', start: 'required' })
    expect(checkEvent({ ...ok, endDate: '2026-12-10' }).end).toBe('incomplete')
    expect(checkEvent({ ...ok, endDate: '2026-12-10', endTime: '17:00' }).end).toBe('beforeStart')
    expect(checkEvent({ ...ok, endDate: '2026-12-10', endTime: '19:00' }).end).toBeUndefined()
    expect(checkEvent({ ...ok, link: 'javascript:alert(1)' }).link).toBe('invalid')
    expect(checkEvent({ ...ok, link: 'ftp://x.example' }).link).toBe('invalid')
    expect(checkEvent({ ...ok, link: 'https://x.example/a' }).link).toBeUndefined()
  })
  it('shows the remaining characters only near the limit', () => {
    expect(remaining(10, 150, 20)).toBeNull()
    expect(remaining(140, 150, 20)).toBe(10)
    expect(remaining(150, 150, 20)).toBe(0)
  })
})
