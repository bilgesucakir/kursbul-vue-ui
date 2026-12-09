import { ApiError } from '@/api/client'
import { errorMessage, t } from '@/i18n'

/** Words for an error of an admin call: the admin texts first (they know the admin's side), then the shared ones. */
export function adminErrorMessage(e: unknown): string {
  if (e instanceof ApiError && e.status !== 0) {
    const own = t.admin.errors[e.code]
    if (own) return own
  }
  return errorMessage(e)
}

/** Words for an error of the two-factor pages (sign-in step and enrolment). Never shows server text. */
export function twoFactorErrorMessage(e: unknown): string {
  if (e instanceof ApiError && e.status !== 0) {
    const own = t.twoFactor.errors[e.code] ?? (e.status === 429 ? t.twoFactor.errors.TOO_MANY_REQUESTS : undefined)
    if (own) return own
  }
  return errorMessage(e)
}
