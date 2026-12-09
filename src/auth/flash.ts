/**
 * One message that must survive a page change (after "log out everywhere", a password change or deleting the account
 * the person lands on the login page or the home page). Kept in memory only; the next page takes it once.
 * Only a key is stored, never text, so the message follows the language.
 */
import { reactive } from 'vue'
import { t } from '@/i18n'

export type FlashKey =
  | 'passwordChanged'
  | 'loggedOutEverywhere'
  | 'accountDeleted'
  | 'providerCreated'
  | 'providerJoined'
  | 'providerDeleted'
  | 'courseCreated'
  | 'courseDuplicated'
  | 'courseDeleted'
  | 'studentCreated'
  | 'studentCreatedPartial'
  | 'studentDeleted'
  | 'attendanceSaved'
  | 'attendanceDeleted'
  | 'applicationSent'
  | 'courseLeft'
  | 'joinSent'

const state = reactive({ key: null as FlashKey | null })

export function setFlash(key: FlashKey): void {
  state.key = key
}

/** Returns the waiting message key and forgets it. */
export function takeFlash(): FlashKey | null {
  const key = state.key
  state.key = null
  return key
}

/** The text of a flash message in the active language. */
export function flashText(key: FlashKey): string {
  switch (key) {
    case 'passwordChanged':
      return t.account.password.changed
    case 'loggedOutEverywhere':
      return t.account.sessions.logoutAllDone
    case 'accountDeleted':
      return t.account.delete.done
    case 'providerCreated':
      return t.provider.created.done
    case 'providerJoined':
      return t.provider.created.accepted
    case 'courseCreated':
      return t.courses.created
    case 'courseDuplicated':
      return t.courses.duplicated
    case 'courseDeleted':
      return t.courses.deleted
    case 'studentCreated':
      return t.students.created
    case 'studentCreatedPartial':
      return t.students.createdPartial
    case 'studentDeleted':
      return t.students.deleted
    case 'attendanceSaved':
      return t.attendance.saved
    case 'attendanceDeleted':
      return t.attendance.deleted
    case 'applicationSent':
      return t.apply.sent
    case 'joinSent':
      return t.myCourses.joinSent
    case 'courseLeft':
      return t.myApps.left
    case 'providerDeleted':
      return t.provider.settings.deleted
  }
}
