/** Small helpers for showing an application in words (both sides). Pure; text comes from `t`. */
import type { ApplicationStatus } from '@/api/types'
import { ApiError } from '@/api/client'
import { formatDay } from '@/format'
import { errorMessage, t } from '@/i18n'
import { fromHeldAt } from '@/panel/attendanceTime'
import { statusKind } from './status'

/** The status as a word (for filters and the timeline; the lists use StatusText, which has the same words). */
export const statusLabel = (status: ApplicationStatus): string => t.status[statusKind(status)]

/** "12 Aralık 2026, 17:00 (Türkiye saati)": the tryout on the Turkish clock, whatever the browser's time zone is. */
export function tryoutWhen(iso: string): string {
  const m = fromHeldAt(iso)
  if (!m) return ''
  return t.appView.tryoutTime(formatDay(m.date), m.time.slice(0, 5))
}

export const fullName = (a: { firstName: string; lastName: string }): string => `${a.firstName} ${a.lastName}`.trim()

/** Seconds as "5 dakika" / "3 saat" (a daily limit can ask for hours). */
export function waitText(seconds: number | null): string {
  const w = t.apply.wait
  if (seconds === null || !Number.isFinite(seconds) || seconds <= 0) return w.some
  if (seconds < 60) return w.seconds(Math.ceil(seconds))
  if (seconds < 3600) return w.minutes(Math.ceil(seconds / 60))
  return w.hours(Math.ceil(seconds / 3600))
}

/**
 * Words for an application error. The student texts of a few shared codes speak of "öğrenci"; here the person is an applicant,
 * so the application form has its own. The server text is never shown.
 */
export function applicationErrorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === 'APPLICATION_LIMIT_REACHED') return t.apply.limit(waitText(e.retryAfter))
    const own = t.apply.codes[e.code]
    if (own) return own
  }
  return errorMessage(e)
}
