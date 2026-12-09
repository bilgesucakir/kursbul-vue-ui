import { beforeEach, describe, expect, it } from 'vitest'
import { router } from './index'
import { session } from '@/auth/session'
import { twoFactorChallenge } from '@/auth/twoFactor'

window.scrollTo = () => {}

function signInAs(type: 'USER' | 'PROVIDER_MANAGER' | 'ADMIN'): void {
  session.state.accountId = 'acc1'
  session.state.emailVerified = true
  session.state.accountType = type
}

beforeEach(async () => {
  session.clear()
  twoFactorChallenge.clear()
  await router.push('/courses')
})

describe('the admin guard (UX only; the API checks the role on every request)', () => {
  it('sends a user and a provider manager to the home page', async () => {
    for (const type of ['USER', 'PROVIDER_MANAGER'] as const) {
      signInAs(type)
      await router.push('/admin/reports')
      expect(router.currentRoute.value.path).toBe('/')
      await router.push('/courses')
    }
  })

  it('sends a signed-out visitor to sign-in', async () => {
    await router.push('/admin')
    expect(router.currentRoute.value.path).toBe('/login')
  })

  it('lets an admin in, on every menu route and the enrolment page', async () => {
    signInAs('ADMIN')
    for (const path of ['/admin', '/admin/reports', '/admin/accounts', '/admin/providers', '/admin/courses', '/admin/applications', '/admin/images', '/admin/memberships', '/admin/branches', '/admin/promotions', '/admin/activity', '/admin/two-factor']) {
      await router.push(path)
      expect(router.currentRoute.value.path, path).toBe(path)
      expect(router.currentRoute.value.meta.adminOnly, path).toBe(true)
      expect(router.currentRoute.value.meta.layout, path).toBe('admin')
    }
  })
})

describe('the two-factor code page', () => {
  it('without a held challenge goes back to sign-in (a reload drops it)', async () => {
    await router.push('/login/two-factor')
    expect(router.currentRoute.value.path).toBe('/login')
  })

  it('with a held challenge it opens', async () => {
    twoFactorChallenge.hold({ result: 'TWO_FACTOR_REQUIRED', challengeToken: 'c', challengeExpiresIn: 300 })
    await router.push('/login/two-factor')
    expect(router.currentRoute.value.path).toBe('/login/two-factor')
  })
})
