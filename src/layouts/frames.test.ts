import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { session } from '@/auth/session'
import { setLang, t } from '@/i18n'
import PublicLayout from './PublicLayout.vue'
import AuthLayout from './AuthLayout.vue'

vi.mock('@/legal/legalLinks', () => ({ legalLinks: { state: { versions: null }, load: vi.fn() }, safeUrl: (u: string) => u }))
vi.mock('@/composables/useUnreadNotifications', () => ({ unread: { state: { count: 0 } }, useUnreadNotifications: () => undefined }))

setLang('tr')

async function mountLayout(layout: typeof PublicLayout | typeof AuthLayout) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
  await router.push('/')
  await router.isReady()
  const w = mount(layout, { global: { plugins: [router] }, slots: { default: '<p>x</p>' } })
  await flushPromises()
  return w
}

describe('PublicLayout', () => {
  it('has the language switch in the footer and not in the header', async () => {
    const w = await mountLayout(PublicLayout)
    expect(w.find('footer .lang').exists()).toBe(true)
    expect(w.find('header .lang').exists()).toBe(false)
  })

  it('a signed-in person does not get the footer switch (they set the language in Profilim); the same for every account type', async () => {
    for (const type of ['USER', 'PROVIDER_OWNER', 'ADMIN']) {
      session.state.accountId = 'acc-1'
      session.state.accountType = type as never
      const w = await mountLayout(PublicLayout)
      expect(w.find('footer .lang').exists(), type).toBe(false)
    }
    session.state.accountId = null
    session.state.accountType = null
    const w = await mountLayout(PublicLayout)
    expect(w.find('footer .lang').exists()).toBe(true)
  })
})

describe('AuthLayout', () => {
  it('has the big two-colour wordmark, the purpose sentence and the language switch in a footer, none in the header', async () => {
    const w = await mountLayout(AuthLayout)
    const mark = w.get('[data-test="auth-wordmark"]')
    expect(mark.text()).toBe(t.brand)
    expect(mark.find('.brand-accent').exists()).toBe(true)
    expect(w.get('[data-test="auth-purpose"]').text()).toBe(t.authPurpose)
    expect(w.find('footer .lang').exists()).toBe(true)
    expect(w.find('header .lang').exists()).toBe(false)
  })
})
