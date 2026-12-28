import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import type { Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import SiteFooter from '@/components/SiteFooter.vue'
import { SUPPORT_EMAIL } from '@/constants'
import { setLang } from '@/i18n'
import { en } from '@/i18n/en'
import { tr } from '@/i18n/tr'
import { router as appRouter } from '@/router'
import SupportView from './SupportView.vue'

vi.mock('@/legal/legalLinks', () => ({ legalLinks: { state: { versions: null }, load: vi.fn() }, safeUrl: (u: string) => u, sitePath: () => null }))

async function mountWith(component: Component, props: Record<string, unknown> = {}) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
  await router.push('/')
  const w = mount(component, { props, global: { plugins: [router] } })
  await flushPromises()
  return w
}

beforeEach(() => setLang('tr'))

describe('Destek', () => {
  it('is open to everyone at a Turkish and an English address', () => {
    for (const [path, lang] of [['/destek', 'tr'], ['/en/support', 'en']]) {
      const r = appRouter.resolve(path)
      expect(r.meta.public, path).toBe(true)
      expect(r.matched[0].props.default, path).toEqual({ lang })
    }
  })

  it('the address decides the language, not the language of the site', async () => {
    const english = await mountWith(SupportView, { lang: 'en' })
    expect(english.get('[data-test="support-title"]').text()).toBe(en.support.title)
    expect(english.findAll('[data-test="support-question"]')).toHaveLength(en.support.groups.flatMap((g) => g.faq).length)
    expect(english.get('[data-test="support-other"]').attributes('href')).toBe('/destek')
    const turkish = await mountWith(SupportView, { lang: 'tr' })
    expect(turkish.get('[data-test="support-title"]').text()).toBe(tr.support.title)
    expect(turkish.get('[data-test="support-other"]').attributes('href')).toBe('/en/support')
  })

  it('goes to the other address when the language of the site is changed on it', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
    await router.push('/destek')
    mount(SupportView, { props: { lang: 'tr' }, global: { plugins: [router] } })
    setLang('en')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/en/support')
  })

  it('shows the support address as a mail link', async () => {
    const w = await mountWith(SupportView, { lang: 'tr' })
    expect(w.get('[data-test="support-mail"]').attributes('href')).toBe(`mailto:${SUPPORT_EMAIL}`)
  })

  it('has three parts with the same number of questions in both languages', () => {
    const shape = (s: typeof tr.support) => s.groups.map((g) => [g.key, g.faq.length])
    expect(tr.support.groups.map((g) => g.key)).toEqual(['general', 'seekers', 'providers'])
    expect(shape(en.support as typeof tr.support)).toEqual(shape(tr.support))
  })

  it('the footer links to it in the language of the site', async () => {
    expect((await mountWith(SiteFooter)).get('[data-test="footer-support"]').attributes('href')).toBe('/destek')
    setLang('en')
    expect((await mountWith(SiteFooter)).get('[data-test="footer-support"]').attributes('href')).toBe('/en/support')
  })
})
