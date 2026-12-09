/**
 * The two-factor challenge of an admin sign-in (API doc 13, doc 23 section 9).
 * The challenge token lives in this module's memory ONLY: never in sessionStorage / localStorage, never in the address,
 * never in a log. It lasts 5 minutes; a reload drops it (the admin signs in again). Like pendingSignup, it is data
 * of one half-finished sign-in.
 */
import { reactive } from 'vue'
import type { TwoFactorChallenge } from '@/api/types'

const state = reactive({
  token: null as string | null,
  /** epoch ms */
  expiresAt: 0,
})

export const twoFactorChallenge = {
  state,

  hold(c: TwoFactorChallenge, now: number = Date.now()): void {
    state.token = c.challengeToken
    state.expiresAt = now + c.challengeExpiresIn * 1000
  },

  /** True while a challenge is held (it may have run out: see isExpired). */
  has(): boolean {
    return state.token !== null
  },

  isExpired(now: number = Date.now()): boolean {
    return state.token === null || now >= state.expiresAt
  },

  /** Milliseconds left, never negative. */
  remainingMs(now: number = Date.now()): number {
    return state.token === null ? 0 : Math.max(0, state.expiresAt - now)
  },

  /** For the verify call only; the caller must not keep or print it. */
  token(): string | null {
    return state.token
  },

  clear(): void {
    state.token = null
    state.expiresAt = 0
  },
}

/** Where the second step lives. The redirect of the sign-in page (a safe path) is kept. */
export function twoFactorLocation(redirect: string | null): { path: string; query?: { redirect: string } } {
  return redirect ? { path: '/login/two-factor', query: { redirect } } : { path: '/login/two-factor' }
}
