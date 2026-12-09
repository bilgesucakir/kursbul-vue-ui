/** Words for the errors of the Kurs alanı tab; codes without a text of their own fall back to the app-wide texts. */
import { ApiError } from '@/api/client'
import { errorMessage, t } from '@/i18n'

export function spaceErrorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    const own = (t.panelSpace.errors as Record<string, string | undefined>)[e.code]
    if (own) return own
  }
  return errorMessage(e)
}
