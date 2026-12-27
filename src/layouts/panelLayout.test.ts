import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { currentProvider } from '@/panel/currentProvider'
import { planAccess } from '@/panel/planAccess'
import type { Membership } from '@/api/types'
import { setLang, t } from '@/i18n'
import PanelLayout from './PanelLayout.vue'

vi.mock('@/panel/applicationCount', () => ({ applicationCount: { state: { unseen: 0 }, refresh: vi.fn() } }))
vi.mock('@/api/providers', () => ({ providerApi: new Proxy({}, { get: () => vi.fn(async () => []) }) }))

setLang('tr')

async function mountAt(path: string) {
  currentProvider.state.providers = [{ id: 'p1', name: 'Demo', myRole: 'OWNER' }]
  currentProvider.state.selectedId = 'p1'
  currentProvider.state.status = 'ready'
  const page = { template: '<div />' }
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/panel/:rest(.*)*', component: page }] })
  await router.push(path)
  await router.isReady()
  const w = mount(PanelLayout, { global: { plugins: [router], stubs: { SiteHeader: true } }, slots: { default: '<p>x</p>' } })
  await flushPromises()
  return w
}

beforeEach(() => vi.clearAllMocks())

describe('the panel side menu', () => {
  it('lists Genel bakış, Kurum, Kurslar, Öğrenciler, ... in that order, and ends with Bildirimler and Yardım', async () => {
    const w = await mountAt('/panel')
    const top = w.findAll('.menu > ul > li > a').map((a) => a.text())
    expect(top.slice(0, 4)).toEqual([t.panel.overview, t.panel.providerSection, t.panel.courses, t.panel.students])
    expect(top.slice(-2)).toEqual([t.notifications.title, t.help.title])
    expect(w.findAll('.menu a').at(-1)!.attributes('href')).toBe('/panel/help')
  })

  it('links Bildirimler to the panel copy of the notifications page', async () => {
    const w = await mountAt('/panel/notifications')
    const link = w.findAll('.menu a').find((a) => a.text() === t.notifications.title)!
    expect(link.attributes('href')).toBe('/panel/notifications')
    expect(link.attributes('aria-current')).toBe('page')
  })

  it('shows the Kurum pages right under the Kurum item while one is open', async () => {
    const w = await mountAt('/panel/provider/team')
    const kurum = w.findAll('.menu > ul > li')[1]!
    expect(kurum.find('ul.sub').exists()).toBe(true)
    expect(kurum.findAll('ul.sub a').map((a) => a.text())).toContain(t.panel.team)
  })

  it('folds the menu behind a Menü button on phones and closes it after a page change', async () => {
    const w = await mountAt('/panel')
    const toggle = w.get('[data-test="menu-toggle"]')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(w.get('nav.menu').classes()).not.toContain('open')
    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(w.get('nav.menu').classes()).toContain('open')
    await w.vm.$router.push('/panel/courses')
    await flushPromises()
    expect(w.get('nav.menu').classes()).not.toContain('open')
  })
})

describe('the panel frame (Design 3.0, quiet)', () => {
  it('wraps the panel in the Design 3.0 colours with the quiet shapes, and the side card is navy', async () => {
    const w = await mountAt('/panel')
    const frame = w.get('[data-test="panel-frame"]')
    expect(frame.classes()).toEqual(expect.arrayContaining(['d3-theme', 'd3-quiet']))
    expect(w.get('aside.side').classes()).toContain('d3-band')
  })

  it('marks only the open page as current', async () => {
    const w = await mountAt('/panel/courses')
    const current = w.findAll('.menu a[aria-current="page"]').map((a) => a.text())
    expect(current).toEqual([t.panel.courses])
  })

  it('shows the plan as its own badge under the kurum, linking to Üyelik', async () => {
    const w = await mountAt('/panel/courses')
    planAccess.state.membership = { planCode: 'PRO', state: 'ACTIVE' } as Membership
    await flushPromises()
    const badge = w.get('[data-test=plan-badge]')
    expect(badge.text()).toBe('Profesyonel plan')
    expect(badge.attributes('href')).toBe('/panel/membership')
    expect(badge.classes()).toContain('pro')
    planAccess.state.membership = { planCode: 'STARTER', state: 'ACTIVE' } as Membership
    await flushPromises()
    expect(w.get('[data-test=plan-badge]').text()).toBe('Başlangıç planı')
    expect(w.get('[data-test=plan-badge]').classes()).not.toContain('pro')
    planAccess.state.membership = null
    await flushPromises()
    expect(w.find('[data-test=plan-badge]').exists()).toBe(false)
  })
})
