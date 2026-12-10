import { describe, expect, it } from 'vitest'
import { setLang, t } from '@/i18n'
import {
  countRows,
  hasErrors,
  isTimeErrorCode,
  mergeRoster,
  NOTE_MAX,
  rowsFromEntries,
  rowsFromRoster,
  setAll,
  toEntries,
  validateAttendance,
} from './attendanceForm'

setLang('tr')

const student = (id: string, over: Record<string, unknown> = {}) => ({ id, firstName: `A${id}`, lastName: 'Yılmaz', passive: false, ...over })

describe('the rows of a new yoklama', () => {
  it('start with nobody ticked and no note', () => {
    const rows = rowsFromRoster([student('1'), student('2', { passive: true })])
    expect(rows.map((r) => r.present)).toEqual([false, false])
    expect(rows[1]!.passive).toBe(true)
    expect(rows[0]!.note).toBe('')
  })

  it('count who came and who did not', () => {
    const rows = setAll(rowsFromRoster([student('1'), student('2'), student('3')]), false)
    expect(countRows(rows)).toEqual({ present: 0, absent: 3 })
    rows[1]!.present = true
    expect(countRows(rows)).toEqual({ present: 1, absent: 2 })
    expect(countRows([])).toEqual({ present: 0, absent: 0 })
  })

  it('tick all and tick none', () => {
    const rows = rowsFromRoster([student('1'), student('2')])
    expect(countRows(setAll(rows, true))).toEqual({ present: 2, absent: 0 })
    expect(countRows(setAll(setAll(rows, true), false))).toEqual({ present: 0, absent: 2 })
    expect(rows.every((r) => !r.present)).toBe(true) // the old list is not changed
  })
})

describe('a new day: the roster is loaded again', () => {
  it('keeps ticks and notes of students still on it, drops the others, adds new ones unticked', () => {
    const old = rowsFromRoster([student('1'), student('2'), student('3')])
    old[0]!.present = true
    old[1]!.note = 'hasta'
    const merged = mergeRoster(old, [student('2'), student('1'), student('4')])
    expect(merged.map((r) => r.studentId)).toEqual(['2', '1', '4']) // the order of the new roster (sorted by name by the API)
    expect(merged.find((r) => r.studentId === '1')!.present).toBe(true)
    expect(merged.find((r) => r.studentId === '2')!.note).toBe('hasta')
    expect(merged.find((r) => r.studentId === '4')).toMatchObject({ present: false, note: '' })
  })
})

describe('the rows of a saved yoklama', () => {
  it('keep the ticks, passive marks and notes (a missing note is empty)', () => {
    const rows = rowsFromEntries([
      { studentId: '1', firstName: 'Ece', lastName: 'Yılmaz', passive: false, present: true, note: null },
      { studentId: '2', firstName: 'Mert', lastName: 'Kaya', passive: true, present: false, note: 'hasta' },
    ])
    expect(rows[0]).toMatchObject({ present: true, note: '' })
    expect(rows[1]).toMatchObject({ present: false, passive: true, note: 'hasta' })
  })
})

describe('what is sent', () => {
  it('lists every row; the note goes for ticked and unticked rows alike, trimmed, and a blank one is left out', () => {
    const rows = rowsFromRoster([student('1'), student('2'), student('3'), student('4')])
    rows[0] = { ...rows[0]!, present: true, note: 'geç geldi' } // a present student keeps the note
    rows[1] = { ...rows[1]!, note: '  hasta  ' }
    rows[2] = { ...rows[2]!, note: '   ' }
    rows[3] = { ...rows[3]!, present: true, note: '   ' }
    expect(toEntries(rows)).toEqual([
      { studentId: '1', present: true, note: 'geç geldi' },
      { studentId: '2', present: false, note: 'hasta' },
      { studentId: '3', present: false },
      { studentId: '4', present: true },
    ])
  })

  it('has no entries for an empty roster', () => {
    expect(toEntries([])).toEqual([])
  })
})

describe('the checks before sending', () => {
  const now = new Date('2026-03-10T12:00:00Z')

  it('passes a good time and notes within the limit', () => {
    expect(hasErrors(validateAttendance('2026-03-10', '15:00', rowsFromRoster([student('1')]), now))).toBe(false)
  })

  it('names a time that is empty, too far ahead or too old', () => {
    expect(validateAttendance('', '15:00', [], now).time).toBe(t.attendance.timeProblems.required)
    expect(validateAttendance('2026-04-01', '15:00', [], now).time).toBe(t.attendance.timeProblems.future)
    expect(validateAttendance('1999-01-01', '15:00', [], now).time).toBe(t.attendance.timeProblems.past)
  })

  it('refuses a note over 500 characters, on a ticked row as well', () => {
    const rows = rowsFromRoster([student('1'), student('2'), student('3')])
    rows[0]!.note = 'x'.repeat(NOTE_MAX + 1)
    rows[1] = { ...rows[1]!, present: true, note: 'y'.repeat(NOTE_MAX + 1) }
    const e = validateAttendance('2026-03-10', '15:00', rows, now)
    expect(e.notes).toEqual({ '1': t.attendance.noteTooLong(NOTE_MAX), '2': t.attendance.noteTooLong(NOTE_MAX) })
    expect(hasErrors(e)).toBe(true)
  })

  it('puts the time codes under the time field', () => {
    expect(isTimeErrorCode('ATTENDANCE_ALREADY_EXISTS')).toBe(true)
    expect(isTimeErrorCode('ATTENDANCE_TIME_INVALID')).toBe(true)
    expect(isTimeErrorCode('STALE_VERSION')).toBe(false)
  })
})
