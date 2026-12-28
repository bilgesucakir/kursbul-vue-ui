/**
 * Session store (no pinia): a small reactive module.
 *  - access token: in memory only
 *  - refresh token: sessionStorage (cleared when the tab closes). See docs/auth.md for the trade-off.
 *  - the account id comes from the login response (no /me endpoints).
 */
import { reactive, computed } from 'vue'
import { twoFactorApi } from '@/api/admin'
import { accountApi, authApi } from '@/api/auth'
import { ApiError, setAuthHandlers } from '@/api/client'
import type { Account, AuthResponse } from '@/api/types'
import { twoFactorChallenge } from './twoFactor'

const REFRESH_KEY = 'kursbul.rt'
/** Refresh a little before the token really expires. */
const EXPIRY_MARGIN_MS = 30_000

const state = reactive({
  accountId: null as string | null,
  emailVerified: false,
  /** USER, PROVIDER_MANAGER or ADMIN, from the account (UX only: the API decides access). null until loaded. */
  accountType: null as Account['accountType'] | null,
  /** For the initials on the account button; null until the account is read. */
  firstName: null as string | null,
  lastName: null as string | null,
  /** The legal texts changed since the account accepted them: /legal-update comes before every other page. */
  legalUpdateRequired: false,
  accessToken: null as string | null,
  /** epoch ms */
  expiresAt: 0,
})

function readRefreshToken(): string | null {
  try {
    return sessionStorage.getItem(REFRESH_KEY)
  } catch {
    return null
  }
}

function writeRefreshToken(value: string | null): void {
  try {
    if (value) sessionStorage.setItem(REFRESH_KEY, value)
    else sessionStorage.removeItem(REFRESH_KEY)
  } catch {
    // storage blocked: the session then lasts only until the page reloads
  }
}

// The refresh token is also kept in a variable, so storage failures do not break a running session.
let refreshTokenMemo: string | null = readRefreshToken()
let inflightRefresh: Promise<boolean> | null = null

function setFromAuth(r: AuthResponse): void {
  state.accountId = r.accountId
  state.emailVerified = r.emailVerified
  state.accessToken = r.accessToken
  state.expiresAt = Date.now() + r.accessTokenExpiresIn * 1000
  refreshTokenMemo = r.refreshToken
  writeRefreshToken(r.refreshToken)
}

function clear(): void {
  twoFactorChallenge.clear()
  state.accountId = null
  state.emailVerified = false
  state.accountType = null
  state.firstName = null
  state.lastName = null
  state.legalUpdateRequired = false
  state.accessToken = null
  state.expiresAt = 0
  refreshTokenMemo = null
  writeRefreshToken(null)
}


let inflightAccount: Promise<void> | null = null

/** Reads the account once to learn its type (USER or PROVIDER_MANAGER). Errors are ignored: the type just stays unknown. */
function loadAccount(): Promise<void> {
  if (inflightAccount) return inflightAccount
  const id = state.accountId
  if (!id) return Promise.resolve()
  inflightAccount = (async () => {
    try {
      const account = await accountApi.get(id)
      if (state.accountId === id) {
        state.accountType = account.accountType
        state.firstName = account.firstName
        state.lastName = account.lastName
        state.legalUpdateRequired = account.legalUpdateRequired === true
      }
    } catch {
      // not fatal; the next ensureAccount() tries again
    } finally {
      inflightAccount = null
    }
  })()
  return inflightAccount
}
/** One refresh at a time: concurrent callers wait for the same promise. */
function refresh(): Promise<boolean> {
  if (inflightRefresh) return inflightRefresh
  const token = refreshTokenMemo
  if (!token) {
    clear()
    return Promise.resolve(false)
  }
  inflightRefresh = (async () => {
    try {
      setFromAuth(await authApi.refresh(token))
      return true
    } catch (e) {
      // Rotation means the old token is dead now. Only a definite 401 ends the session;
      // a network error keeps it so the person can retry.
      if (e instanceof ApiError && e.status !== 0 && e.status < 500) clear()
      return false
    } finally {
      inflightRefresh = null
    }
  })()
  return inflightRefresh
}

async function getAccessToken(): Promise<string | null> {
  if (state.accessToken && Date.now() < state.expiresAt - EXPIRY_MARGIN_MS) return state.accessToken
  if (!refreshTokenMemo) return state.accessToken
  await refresh()
  return state.accessToken
}

setAuthHandlers({ getAccessToken, refresh })

export const session = {
  state,
  isAuthenticated: computed(() => state.accountId !== null),
  isVerified: computed(() => state.emailVerified),
  isProviderManager: computed(() => state.accountType === 'PROVIDER_MANAGER'),
  /** UX only (the admin routes check the role on every request). */
  isAdmin: computed(() => state.accountType === 'ADMIN'),
  /** First letters of the first and last name ("AY"), or '' while the name is unknown. */
  initials: computed(() => {
    const letters = [state.firstName, state.lastName].map((n) => Array.from((n ?? '').trim())[0] ?? '')
    return letters.join('').toLocaleUpperCase('tr-TR')
  }),

  /** Makes sure the account type is known (one read, shared). Used by the router guard for the panel. */
  async ensureAccount(): Promise<void> {
    if (state.accountId && state.accountType === null) await loadAccount()
  },

  /**
   * Where a signed-in person starts: the account type decides the side (one app, two sides; API doc 01).
   * Provider managers land in the provider panel, everyone else on the public home page.
   */
  async homePath(): Promise<string> {
    await this.ensureAccount()
    return state.accountType === 'PROVIDER_MANAGER' ? '/panel' : '/'
  },

  /** Call once at start: turns a stored refresh token into a live session. */
  async restore(): Promise<void> {
    if (refreshTokenMemo && (await refresh())) await loadAccount()
  },

  /**
   * Password sign-in. An admin with two-factor on gets a challenge instead of a session: it is held in memory
   * (src/auth/twoFactor.ts) and the answer is 'TWO_FACTOR'; the caller goes to /login/two-factor.
   */
  async login(email: string, password: string): Promise<'SESSION' | 'TWO_FACTOR'> {
    const r = await authApi.login(email, password)
    if (r.result === 'TWO_FACTOR_REQUIRED') {
      twoFactorChallenge.hold(r)
      return 'TWO_FACTOR'
    }
    setFromAuth(r)
    await loadAccount()
    return 'SESSION'
  },

  /**
   * Second step: the 6-digit code or a recovery code. On success the challenge is dropped and the session starts like a
   * normal sign-in. A wrong code keeps the challenge (the error is thrown on); expiry is checked by the caller first.
   */
  async verifyTwoFactor(code: string): Promise<void> {
    const token = twoFactorChallenge.token()
    if (!token) throw new ApiError(401, 'INVALID_TWO_FACTOR_CODE', 'No challenge')
    setFromAuth(await twoFactorApi.verify(token, code))
    twoFactorChallenge.clear()
    await loadAccount()
  },

  start(r: AuthResponse): void {
    setFromAuth(r)
    void loadAccount()
  },

  /** After the new legal texts were accepted. */
  legalAccepted(): void {
    state.legalUpdateRequired = false
  },

  markVerified(): void {
    state.emailVerified = true
    void loadAccount()
  },

  /** Normal logout: tell the API (best effort), then forget everything locally. */
  async logout(): Promise<void> {
    const token = refreshTokenMemo
    try {
      if (token) await authApi.logout(token)
    } catch {
      // The server may already have ended the session; we forget it locally anyway.
    } finally {
      clear()
    }
  },

  /** For when the server already ended the session (e.g. after "revoke all"). */
  clear,
}
