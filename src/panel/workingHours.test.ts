import { beforeEach, describe, expect, it } from 'vitest'
import type { WorkingHours } from '@/api/types'
import { setLang } from '@/i18n'
import {
  buildDays,
  changeMode,
  DEFAULT_RANGE,
  detectMode,
  emptyHoursForm,
  hoursSnapshot,
  hoursSummary,
  hoursSummaryText,
  hoursToForm,
  hoursToRequest,
  startHours,
  validateHours,
  WEEKDAY_NAMES,
} from './workingHours'
import type { DayForm, HoursForm } from './workingHours'

beforeEach(() => setLang('tr'))

/** "08:00-17:00" or "" (closed) for each of Monday to Sunday. */
function week(spec: string[], holidaysClosed = true): WorkingHours {
  return {
    days: WEEKDAY_NAMES.map((day, i) => {
      const s = spec[i] ?? ''
      if (!s) return { day, open: false, opensAt: null, closesAt: null }
      const [opensAt, closesAt] = s.split('-')
      return { day, open: true, opensAt: opensAt!, closesAt: closesAt! }
    }),
    publicHolidaysClosed: holidaysClosed,
  }
}
const same = (s: string, n: number) => Array.from({ length: n }, () => s)

// The three examples of the owner.
const EX1 = week([...same('08:00-17:00', 5), '', ''])
const EX2 = week(['10:00-16:00', '10:00-16:00', '12:00-18:00', '12:00-18:00', '12:00-18:00', '08:00-12:00', ''])
const EX3 = week(same('12:00-18:00', 7))

describe('detectMode', () => {
  it('Hafta içi: Monday to Friday open with one range, the weekend closed', () => {
    expect(detectMode(EX1.days)).toEqual({ mode: 'WEEKDAYS', range: { opensAt: '08:00', closesAt: '17:00' } })
  })
  it('Hafta sonu: Saturday and Sunday open with one range, the week closed', () => {
    const wh = week(['', '', '', '', '', '10:00-14:00', '10:00-14:00'])
    expect(detectMode(wh.days)).toEqual({ mode: 'WEEKEND', range: { opensAt: '10:00', closesAt: '14:00' } })
  })
  it('Her gün: all seven open with one range', () => {
    expect(detectMode(EX3.days)).toEqual({ mode: 'EVERY_DAY', range: { opensAt: '12:00', closesAt: '18:00' } })
  })
  it('Özel seçim for everything else, with the first open day as the range', () => {
    expect(detectMode(EX2.days)).toEqual({ mode: 'CUSTOM', range: { opensAt: '10:00', closesAt: '16:00' } })
  })
  it('Özel seçim when the weekdays differ, when one weekday is closed, or when Saturday is also open', () => {
    expect(detectMode(week(['08:00-17:00', '08:00-17:00', '08:00-17:00', '08:00-17:00', '08:00-16:00', '', '']).days).mode).toBe('CUSTOM')
    expect(detectMode(week(['08:00-17:00', '', '08:00-17:00', '08:00-17:00', '08:00-17:00', '', '']).days).mode).toBe('CUSTOM')
    expect(detectMode(week([...same('08:00-17:00', 6), '']).days).mode).toBe('CUSTOM')
  })
  it('all closed is Özel seçim with the default range', () => {
    expect(detectMode(week([]).days)).toEqual({ mode: 'CUSTOM', range: { ...DEFAULT_RANGE } })
  })
  it('does not depend on the order of the days or on seconds in the times', () => {
    const shuffled = [...EX1.days].reverse().map((d) => (d.open ? { ...d, opensAt: '08:00:00', closesAt: '17:00:00' } : d))
    expect(detectMode(shuffled).mode).toBe('WEEKDAYS')
  })
})

describe('buildDays', () => {
  const range = { opensAt: '08:00', closesAt: '17:00' }
  it('builds the seven days, Monday first, for each shortcut', () => {
    const open = (mode: Parameters<typeof buildDays>[0]) => buildDays(mode, range).map((d) => d.open)
    expect(buildDays('WEEKDAYS', range).map((d) => d.day)).toEqual(WEEKDAY_NAMES)
    expect(open('WEEKDAYS')).toEqual([true, true, true, true, true, false, false])
    expect(open('WEEKEND')).toEqual([false, false, false, false, false, true, true])
    expect(open('EVERY_DAY')).toEqual([true, true, true, true, true, true, true])
  })
  it('closed days have no times', () => {
    const sun = buildDays('WEEKDAYS', range)[6]
    expect(sun).toEqual({ day: 'SUNDAY', open: false, opensAt: null, closesAt: null })
  })
  it('Özel seçim uses its own rows and drops the times of a closed row', () => {
    const rows: DayForm[] = WEEKDAY_NAMES.map((_, i) => ({ open: i === 2, opensAt: '10:00', closesAt: '11:00' }))
    const days = buildDays('CUSTOM', range, rows)
    expect(days[2]).toEqual({ day: 'WEDNESDAY', open: true, opensAt: '10:00', closesAt: '11:00' })
    expect(days[0]).toEqual({ day: 'MONDAY', open: false, opensAt: null, closesAt: null })
  })
})

describe('the three owner examples round-trip (API answer -> form -> request)', () => {
  for (const [name, wh, mode] of [
    ['hafta içi her gün 08–17', EX1, 'WEEKDAYS'],
    ['Pzt–Salı 10–16, Çrş–Cuma 12–18, Cumartesi 08–12', EX2, 'CUSTOM'],
    ['her gün 12–18, resmi tatiller hariç', EX3, 'EVERY_DAY'],
  ] as const) {
    it(name, () => {
      const f = hoursToForm(wh)
      expect(f.enabled).toBe(true)
      expect(f.mode).toBe(mode)
      expect(hoursToRequest(f)).toEqual(wh)
    })
  }

  it('a holiday flag set to open survives', () => {
    const wh = week(same('09:00-18:00', 7), false)
    expect(hoursToRequest(hoursToForm(wh))?.publicHolidaysClosed).toBe(false)
  })
})

describe('the form', () => {
  it('starts off: nothing to send until the person adds hours', () => {
    const f = emptyHoursForm()
    expect(f.enabled).toBe(false)
    expect(hoursToRequest(f)).toBeUndefined()
    expect(hoursToForm(null).enabled).toBe(false)
    expect(validateHours(f)).toEqual({})
  })
  it('"add" starts with Hafta içi 09:00–18:00 and the holiday tick on', () => {
    const f = emptyHoursForm()
    startHours(f)
    expect(f.mode).toBe('WEEKDAYS')
    expect(f.publicHolidaysClosed).toBe(true)
    expect(hoursToRequest(f)).toEqual(week([...same('09:00-18:00', 5), '', '']))
  })
  it('the snapshot changes with any day, time or the holiday flag, and not with a mode change that sends the same days', () => {
    const f = hoursToForm(EX1)
    const before = hoursSnapshot(f)
    changeMode(f, 'CUSTOM')
    expect(hoursSnapshot(f)).toBe(before)
    f.days[5]!.open = true
    expect(hoursSnapshot(f)).not.toBe(before)
    const g = hoursToForm(EX1)
    g.publicHolidaysClosed = false
    expect(hoursSnapshot(g)).not.toBe(before)
    g.publicHolidaysClosed = true
    g.range.closesAt = '17:30'
    expect(hoursSnapshot(g)).not.toBe(before)
    expect(hoursSnapshot(emptyHoursForm())).toBe('null')
  })
})

describe('changeMode', () => {
  it('shortcut to Özel seçim keeps the values: the days are written out', () => {
    const f = hoursToForm(EX1)
    changeMode(f, 'CUSTOM')
    expect(f.mode).toBe('CUSTOM')
    expect(f.days.map((d) => d.open)).toEqual([true, true, true, true, true, false, false])
    expect(f.days[0]).toMatchObject({ opensAt: '08:00', closesAt: '17:00' })
    expect(hoursToRequest(f)).toEqual(EX1)
  })
  it('shortcut to shortcut keeps the range', () => {
    const f = hoursToForm(EX1)
    changeMode(f, 'EVERY_DAY')
    expect(f.range).toEqual({ opensAt: '08:00', closesAt: '17:00' })
    expect(hoursToRequest(f)?.days.every((d) => d.open)).toBe(true)
  })
  it('Özel seçim to a shortcut takes the first open day', () => {
    const f = hoursToForm(EX2)
    f.days[0]!.open = false // Monday closed: Tuesday (10–16) is the first open day
    f.days[1]!.opensAt = '11:00'
    changeMode(f, 'WEEKDAYS')
    expect(f.range).toEqual({ opensAt: '11:00', closesAt: '16:00' })
  })
  it('Özel seçim with no open day goes back to the default range', () => {
    const f = hoursToForm(week([]))
    changeMode(f, 'EVERY_DAY')
    expect(f.range).toEqual({ ...DEFAULT_RANGE })
  })
  it('does nothing when the mode is the same', () => {
    const f = hoursToForm(EX1)
    const days = f.days
    changeMode(f, 'WEEKDAYS')
    expect(f.days).toBe(days)
  })
})

describe('validateHours', () => {
  function custom(): HoursForm {
    const f = hoursToForm(EX2)
    return f
  }
  it('accepts the examples', () => {
    for (const wh of [EX1, EX2, EX3]) expect(validateHours(hoursToForm(wh))).toEqual({})
  })
  it('closing must be later than opening: shortcut range', () => {
    const f = hoursToForm(EX1)
    f.range.closesAt = '08:00'
    expect(Object.keys(validateHours(f))).toEqual(['range'])
    f.range.closesAt = '07:59'
    expect(Object.keys(validateHours(f))).toEqual(['range'])
    f.range.closesAt = '08:01'
    expect(validateHours(f)).toEqual({})
  })
  it('times are needed', () => {
    const f = hoursToForm(EX1)
    f.range.opensAt = ''
    expect(Object.keys(validateHours(f))).toEqual(['range'])
  })
  it('Özel seçim: the error sits on the row (0 = Monday) and a closed row is not checked', () => {
    const f = custom()
    f.days[3]!.closesAt = '09:00' // Thursday 12:00 -> 09:00
    f.days[6]!.opensAt = '' // Sunday is closed: ignored
    expect(Object.keys(validateHours(f))).toEqual(['day.3'])
    f.days[6]!.open = true
    expect(Object.keys(validateHours(f)).sort()).toEqual(['day.3', 'day.6'])
  })
  it('Özel seçim with every day closed is allowed; the shortcuts always have open days', () => {
    const f = hoursToForm(week([]))
    expect(f.mode).toBe('CUSTOM')
    expect(validateHours(f)).toEqual({})
    expect(hoursToRequest(f)?.days.every((d) => !d.open)).toBe(true)
    for (const mode of ['WEEKDAYS', 'WEEKEND', 'EVERY_DAY'] as const) {
      changeMode(f, mode)
      expect(hoursToRequest(f)?.days.some((d) => d.open)).toBe(true)
    }
  })
  it('does not check while the picker is off', () => {
    const f = emptyHoursForm()
    f.range.closesAt = '00:00'
    expect(validateHours(f)).toEqual({})
  })
})

describe('summary text', () => {
  it('Turkish: the three examples', () => {
    expect(hoursSummary(EX1)).toEqual(['Hafta içi 08:00–17:00', 'Hafta sonu kapalı', 'Resmi tatillerde kapalı'])
    expect(hoursSummary(EX2)).toEqual([
      'Pzt–Sal 10:00–16:00',
      'Çar–Cum 12:00–18:00',
      'Cumartesi 08:00–12:00',
      'Pazar kapalı',
      'Resmi tatillerde kapalı',
    ])
    expect(hoursSummary(EX3)).toEqual(['Her gün 12:00–18:00', 'Resmi tatillerde kapalı'])
  })
  it('Turkish on one line', () => {
    expect(hoursSummaryText(EX2)).toBe('Pzt–Sal 10:00–16:00, Çar–Cum 12:00–18:00, Cumartesi 08:00–12:00, Pazar kapalı, Resmi tatillerde kapalı')
  })
  it('English: the three examples', () => {
    setLang('en')
    expect(hoursSummary(EX1)).toEqual(['Weekdays 08:00–17:00', 'Weekends closed', 'Closed on public holidays'])
    expect(hoursSummary(EX2)).toEqual([
      'Mon–Tue 10:00–16:00',
      'Wed–Fri 12:00–18:00',
      'Saturday 08:00–12:00',
      'Sunday closed',
      'Closed on public holidays',
    ])
    expect(hoursSummary(EX3)).toEqual(['Every day 12:00–18:00', 'Closed on public holidays'])
    expect(hoursSummaryText(EX1)).toBe('Weekdays 08:00–17:00, Weekends closed, Closed on public holidays')
  })
  it('groups runs that are not Hafta içi or Hafta sonu by their short names, closed runs too', () => {
    const wh = week(['09:00-18:00', '09:00-18:00', '09:00-18:00', '', '', '', '10:00-14:00'], false)
    expect(hoursSummary(wh)).toEqual(['Pzt–Çar 09:00–18:00', 'Per–Cmt kapalı', 'Pazar 10:00–14:00', 'Resmi tatillerde açık'])
  })
  it('a week open Monday to Saturday is one run, not Hafta içi plus a day', () => {
    expect(hoursSummary(week([...same('09:00-18:00', 6), ''])).slice(0, 2)).toEqual(['Pzt–Cmt 09:00–18:00', 'Pazar kapalı'])
  })
  it('every day closed', () => {
    expect(hoursSummary(week([]))).toEqual(['Her gün kapalı', 'Resmi tatillerde kapalı'])
  })
})
