/**
 * The ticked list of a yoklama (docs/tabs/panel-attendance.md). Pure functions over a list of rows, so they are tested without a screen.
 *
 * Decisions:
 *  - A new yoklama starts with nobody ticked (the coach ticks who came); "Hepsini işaretle" ticks everybody.
 *  - Every row has a Not field, ticked or not (the API keeps a note for a present student too). Every non-blank note is sent, trimmed.
 *  - When the date changes, the roster of the new day is loaded and the ticks and notes of students that are still on it are kept.
 */
import type { AttendanceEntry, AttendanceEntryRequest, RosterStudent } from '@/api/types'
import { t } from '@/i18n'
import { checkHeldAt } from './attendanceTime'

export const NOTE_MAX = 500

export interface AttendanceRow {
  studentId: string
  firstName: string
  lastName: string
  passive: boolean
  present: boolean
  note: string
}

export function rowsFromRoster(students: RosterStudent[]): AttendanceRow[] {
  return students.map((s) => ({ studentId: s.id, firstName: s.firstName, lastName: s.lastName, passive: s.passive, present: false, note: '' }))
}

export function rowsFromEntries(entries: AttendanceEntry[]): AttendanceRow[] {
  return entries.map((e) => ({
    studentId: e.studentId,
    firstName: e.firstName,
    lastName: e.lastName,
    passive: e.passive,
    present: e.present,
    note: e.note ?? '',
  }))
}

/** The roster of a new day, with the ticks and notes of the students who were on the old list kept. */
export function mergeRoster(current: AttendanceRow[], students: RosterStudent[]): AttendanceRow[] {
  const byId = new Map(current.map((r) => [r.studentId, r]))
  return rowsFromRoster(students).map((r) => {
    const old = byId.get(r.studentId)
    return old ? { ...r, present: old.present, note: old.note } : r
  })
}

export function countRows(rows: AttendanceRow[]): { present: number; absent: number } {
  const present = rows.filter((r) => r.present).length
  return { present, absent: rows.length - present }
}

export function setAll(rows: AttendanceRow[], present: boolean): AttendanceRow[] {
  return rows.map((r) => ({ ...r, present }))
}

/** The entries to send: every row, with its note (ticked or not) when it is not blank. */
export function toEntries(rows: AttendanceRow[]): AttendanceEntryRequest[] {
  return rows.map((r) => {
    const note = r.note.trim()
    return note ? { studentId: r.studentId, present: r.present, note } : { studentId: r.studentId, present: r.present }
  })
}

export interface AttendanceErrors {
  time?: string
  /** By student id */
  notes?: Record<string, string>
}

/** The checks before sending: a usable time and notes within 500 characters. */
export function validateAttendance(date: string, time: string, rows: AttendanceRow[], now: Date = new Date()): AttendanceErrors {
  const errors: AttendanceErrors = {}
  const problem = checkHeldAt(date, time, now)
  if (problem) errors.time = t.attendance.timeProblems[problem]
  for (const r of rows) {
    if (r.note.trim().length > NOTE_MAX) (errors.notes ??= {})[r.studentId] = t.attendance.noteTooLong(NOTE_MAX)
  }
  return errors
}

export function hasErrors(e: AttendanceErrors): boolean {
  return Boolean(e.time) || Object.keys(e.notes ?? {}).length > 0
}

/** Codes that belong under the time field. */
export function isTimeErrorCode(code: string): boolean {
  return code === 'ATTENDANCE_TIME_INVALID' || code === 'ATTENDANCE_ALREADY_EXISTS'
}
