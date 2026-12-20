import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { router as appRouter } from '@/router'
import { setLang, t } from '@/i18n'
import LoginView from './LoginView.vue'
import RegisterView from './RegisterView.vue'
import ForgotPasswordView from './ForgotPasswordView.vue'
import VerifyEmailView from './VerifyEmailView.vue'

// Never a real server.
vi.mock('@/api/auth', () => ({ authApi: { login: vi.fn(), refresh: vi.fn(), logout: vi.fn() }, accountApi: { get: vi.fn(), resendEmailCode: vi.fn() } }))

setLang('tr')

async function mountView(view: object) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
  await router.push('/')
  await router.isReady()
  const w = mount(view, { global: { plugins: [router], stubs: { GoogleSignInButton: true, AppleSignInButton: true } } })
  await flushPromises()
  return w
}

describe('Design 3.0 sign-in pages', () => {
  it('every sign-in route opts in with design3 and keeps the auth frame', () => {
    for (const name of ['login', 'register', 'forgotPassword', 'socialSignup', 'loginTwoFactor', 'verifyEmail']) {
      const route = appRouter.getRoutes().find((r) => r.name === name)
      expect(route?.meta.design3, name).toBe(true)
      expect(route?.meta.layout, name).toBe('auth')
    }
  })

  it.each([
    ['login', LoginView, t.login.title, false],
    ['register', RegisterView, t.register.title, false],
    ['forgot password', ForgotPasswordView, t.forgot.title, true],
    ['verify email', VerifyEmailView, t.verify.title, true],
  ])('%s: centred wordmark and pitch on the band, the title in the card', async (_n, view, title, hasLead) => {
    const w = await mountView(view)
    expect(w.find('.d3-theme').exists()).toBe(true)
    expect(w.find('.band.d3-band').exists()).toBe(true)
    expect(w.get('[data-test="auth-pitch"]').text()).toBe(t.authLead.pitch)
    expect(w.get('[data-test="auth-card"] h1').text()).toBe(title)
    // login and register: no line after the title (owner, 2026-12-20)
    expect(w.find('[data-test="auth-lead"]').exists()).toBe(hasLead)
    expect(w.findAll('[data-test="auth-card"]')).toHaveLength(1)
    expect(w.find('.card').exists()).toBe(false)
  })
})
