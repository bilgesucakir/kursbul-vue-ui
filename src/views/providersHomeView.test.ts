import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import type { Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { session } from '@/auth/session'
import SiteFooter from '@/components/SiteFooter.vue'
import { setLang, t } from '@/i18n'
import { router as appRouter } from '@/router'
import ProvidersHomeView from './ProvidersHomeView.vue'
import RegisterView from './RegisterView.vue'

vi.mock('@/legal/legalLinks', () => ({ legalLinks: { state: { versions: null }, load: vi.fn() }, safeUrl: () => null, sitePath: () => null }))

async function mountAt(component: Component, path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
  await router.push(path)
  const w = mount(component, { global: { plugins: [router] } })
  await flushPromises()
  return w
}

beforeEach(() => {
  setLang('tr')
  session.state.accountId = null
  session.state.accountType = null
})

describe('Kurumlar için', () => {
  it('is a public page the footer links to', async () => {
    expect(appRouter.resolve('/kurumlar-icin').meta).toMatchObject({ public: true, design3: true })
    expect((await mountAt(SiteFooter, '/')).get('[data-test="footer-providers"]').attributes('href')).toBe('/kurumlar-icin')
  })

  it('the switch marks this page and links back to the home page', async () => {
    const links = (await mountAt(ProvidersHomeView, '/kurumlar-icin')).findAll('[data-test="home-switch"] a')
    expect(links.map((a) => a.attributes('href'))).toEqual(['/', '/kurumlar-icin'])
    expect(links.map((a) => a.attributes('aria-current'))).toEqual([undefined, 'page'])
  })

  it('signed out: opens sign-up; a manager goes to the panel; a user account gets a note', async () => {
    let w = await mountAt(ProvidersHomeView, '/kurumlar-icin')
    expect(w.get('[data-test="providers-open"]').attributes('href')).toBe('/register?account=provider')
    session.state.accountId = 'a1'
    session.state.accountType = 'PROVIDER_MANAGER'
    w = await mountAt(ProvidersHomeView, '/kurumlar-icin')
    expect(w.get('[data-test="providers-panel"]').attributes('href')).toBe('/panel')
    session.state.accountType = 'USER'
    w = await mountAt(ProvidersHomeView, '/kurumlar-icin')
    expect(w.get('[data-test="providers-other-account"]').text()).toBe(t.landing.providers.otherAccount)
    expect(w.find('a[href^="/register"]').exists()).toBe(false)
  })

  it('sign-up opens with the kurum account chosen only from that link', async () => {
    const chosen = async (path: string) =>
      (await mountAt(RegisterView, path)).get<HTMLInputElement>('input[value="PROVIDER_MANAGER"]').element.checked
    expect(await chosen('/register?account=provider')).toBe(true)
    expect(await chosen('/register')).toBe(false)
  })

  it('the line under the wordmark on sign-up follows the account type', async () => {
    const w = await mountAt(RegisterView, '/register')
    expect(w.get('[data-test="auth-pitch"]').text()).toBe(t.authLead.pitch)
    await w.get('input[value="PROVIDER_MANAGER"]').setValue()
    expect(w.get('[data-test="auth-pitch"]').text()).toBe(t.authLead.pitchProvider)
    await w.get('input[value="USER"]').setValue()
    expect(w.get('[data-test="auth-pitch"]').text()).toBe(t.authLead.pitch)
  })
})
