/**
 * Words for the errors of the Aidat screens. Most codes have one text for the whole app (src/i18n); two read differently here:
 * STUDENT_NOT_ENROLLED (the Yoklama text talks about a day) and INVALID_PERIOD (the totals range).
 */
import { ApiError } from '@/api/client'
import { errorMessage, t } from '@/i18n'

export function duesErrorMessage(e: unknown): string {
  if (e instanceof ApiError && e.code === 'STUDENT_NOT_ENROLLED') return t.dues.errors.notEnrolled
  return errorMessage(e)
}

export function totalsErrorMessage(e: unknown): string {
  if (e instanceof ApiError && e.code === 'INVALID_PERIOD') return t.dues.errors.totalsRange
  return errorMessage(e)
}
