import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { authApi, accountApi } from '@/api/auth'
import { twoFactorApi } from '@/api/admin'
import { handleSocialResult } from './social'
import { session } from './session'
import { twoFactorChallenge, twoFactorLocation } from './twoFactor'

// Never a real server.
vi.mock('@/api/auth', () => ({
  authApi: { login: vi.fn(), refresh: vi.fn(), logout: vi.fn() },
  accountApi: { get: vi.fn() },
}))
vi.mock('@/api/admin', () => ({ twoFactorApi: { verify: vi.fn() } }))

const CHALLENGE = 'challenge-token-value-123'
const challenge = { result: 'TWO_FACTOR_REQUIRED' as const, challengeToken: CHALLENGE, challengeExpiresIn: 300 }
const tokens = { accessToken: 'access-1', refreshToken: 'refresh-1', accessTokenExpiresIn: 900, accountId: 'acc1', emailVerified: true }

/** Everything the page could have written into storage, as one string. */
function storageDump(): string {
  const parts: string[] = []
  for (const s of [localStorage, sessionStorage]) for (let i = 0; i < s.length; i++) parts.push(s.key(i)!, s.getItem(s.key(i)!) ?? '')
  return parts.join('|')
}

beforeEach(() => {
  vi.clearAllMocks()
  session.clear()
  twoFactorChallenge.clear()
  sessionStorage.clear()
  localStorage.clear()
  vi.mocked(accountApi.get).mockResolvedValue({ accountType: 'ADMIN', firstName: 'A', lastName: 'B' } as never)
})

describe('password sign-in answered with a challenge', () => {
  it('holds the challenge in memory, starts no session and says TWO_FACTOR', async () => {
    vi.mocked(authApi.login).mockResolvedValue(challenge)
    const answer = await session.login('a@example.test', 'pw')
    expect(answer).toBe('TWO_FACTOR')
    expect(twoFactorChallenge.has()).toBe(true)
    expect(session.isAuthenticated.value).toBe(false)
    expect(session.state.accessToken).toBeNull()
    expect(twoFactorChallenge.isExpired()).toBe(false)
  })

  it('never writes the challenge token to localStorage or sessionStorage', async () => {
    vi.mocked(authApi.login).mockResolvedValue(challenge)
    await session.login('a@example.test', 'pw')
    expect(storageDump()).not.toContain(CHALLENGE)
    expect(storageDump()).toBe('')
  })

  it('a normal answer (result SESSION) still starts the session', async () => {
    vi.mocked(authApi.login).mockResolvedValue({ result: 'SESSION', ...tokens })
    expect(await session.login('a@example.test', 'pw')).toBe('SESSION')
    expect(session.isAuthenticated.value).toBe(true)
    expect(twoFactorChallenge.has()).toBe(false)
  })
})

describe('verifying the code', () => {
  it('sends the held challenge with the code, then starts the session and drops the challenge', async () => {
    vi.mocked(authApi.login).mockResolvedValue(challenge)
    vi.mocked(twoFactorApi.verify).mockResolvedValue(tokens)
    await session.login('a@example.test', 'pw')
    await session.verifyTwoFactor('123456')
    expect(twoFactorApi.verify).toHaveBeenCalledWith(CHALLENGE, '123456')
    expect(session.isAuthenticated.value).toBe(true)
    expect(session.isAdmin.value).toBe(true)
    expect(twoFactorChallenge.has()).toBe(false)
    // the refresh token is in sessionStorage as before; the challenge token is nowhere in storage
    expect(sessionStorage.getItem('kursbul.rt')).toBe('refresh-1')
    expect(storageDump()).not.toContain(CHALLENGE)
  })

  it('a wrong code keeps the challenge so the admin can try again', async () => {
    vi.mocked(authApi.login).mockResolvedValue(challenge)
    vi.mocked(twoFactorApi.verify).mockRejectedValue(new ApiError(401, 'INVALID_TWO_FACTOR_CODE', 'x'))
    await session.login('a@example.test', 'pw')
    await expect(session.verifyTwoFactor('000000')).rejects.toMatchObject({ code: 'INVALID_TWO_FACTOR_CODE' })
    expect(twoFactorChallenge.has()).toBe(true)
    expect(session.isAuthenticated.value).toBe(false)
  })

  it('without a challenge nothing is sent', async () => {
    await expect(session.verifyTwoFactor('123456')).rejects.toBeInstanceOf(ApiError)
    expect(twoFactorApi.verify).not.toHaveBeenCalled()
  })
})

describe('expiry', () => {
  it('the challenge runs out after challengeExpiresIn seconds', () => {
    const t0 = 1_000_000
    twoFactorChallenge.hold(challenge, t0)
    expect(twoFactorChallenge.isExpired(t0 + 299_000)).toBe(false)
    expect(twoFactorChallenge.isExpired(t0 + 300_000)).toBe(true)
    expect(twoFactorChallenge.remainingMs(t0 + 400_000)).toBe(0)
  })

  it('logging out or clearing the session drops a held challenge', () => {
    twoFactorChallenge.hold(challenge)
    session.clear()
    expect(twoFactorChallenge.has()).toBe(false)
  })
})

describe('Google and Apple answers', () => {
  it('a challenge goes to the code page, keeping the redirect, and is held in memory only', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/login', component: { template: '<div />' } }, { path: '/login/two-factor', component: { template: '<div />' } }],
    })
    await router.push('/login?redirect=/admin/reports')
    await handleSocialResult(challenge, router)
    expect(router.currentRoute.value.path).toBe('/login/two-factor')
    expect(router.currentRoute.value.query.redirect).toBe('/admin/reports')
    expect(twoFactorChallenge.has()).toBe(true)
    expect(router.currentRoute.value.fullPath).not.toContain(CHALLENGE)
    expect(storageDump()).not.toContain(CHALLENGE)
  })

  it('twoFactorLocation leaves the redirect out when there is none', () => {
    expect(twoFactorLocation(null)).toEqual({ path: '/login/two-factor' })
    expect(twoFactorLocation('/admin')).toEqual({ path: '/login/two-factor', query: { redirect: '/admin' } })
  })
})
