import { ApiError } from '@/api/client'
import { errorMessage, t } from '@/i18n'

/** An error of a chat call in words: our own text by code (never the server's), then the general ones. */
export function chatErrorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    const own = t.chat.errors[e.code]
    if (own) return own
    if (e.status === 429) return t.chat.errors.TOO_MANY_REQUESTS!
  }
  return errorMessage(e)
}

/** Codes after which the conversation should be read again (the state changed under us). */
export const RELOAD_CODES = ['CONVERSATION_BLOCKED', 'CONVERSATION_UNAVAILABLE']
export const shouldReload = (e: unknown): boolean => e instanceof ApiError && RELOAD_CODES.includes(e.code)
