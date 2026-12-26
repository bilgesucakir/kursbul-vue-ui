import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { providerApi } from '@/api/providers'
import { currentProvider } from '@/panel/currentProvider'
import { PLAN_FEATURES } from '@/panel/planFeatures'
import { setLang, t } from '@/i18n'
import MembershipView from './MembershipView.vue'

vi.mock('@/api/providers', () => ({ providerApi: { membership: vi.fn() } }))

setLang('tr')

const membership = (over: Record<string, unknown> = {}) => ({
  state: 'ACTIVE', planCode: 'PRO', freeTrial: false, expiresAt: '2027-01-06T09:00:00Z', source: 'APP_STORE', autoRenew: true,
  purchasedByYou: false, entitlements: [{ key: 'MAX_COURSES', enabled: true, limit: null, used: 7 }], enforce: true, purchaseHint: 'app', ...over,
})

async function mountPage() {
  currentProvider.state.providers = [{ id: 'p1', name: 'Demo', myRole: 'OWNER' }]
  currentProvider.state.selectedId = 'p1'
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/panel/membership', component: MembershipView }] })
  await router.push('/panel/membership')
  await router.isReady()
  const w = mount(MembershipView, { global: { plugins: [router] } })
  await flushPromises()
  return w
}

beforeEach(() => vi.clearAllMocks())

describe('membership page', () => {
  it('names the plan, the end date, the store, and says it is bought in the app (no price, no buy button)', async () => {
    vi.mocked(providerApi.membership).mockResolvedValue(membership() as never)
    const w = await mountPage()
    expect(w.get('[data-test=plan-badge]').text()).toBe('Profesyonel')
    expect(w.get('[data-test=plan-card]').classes()).toContain('pro')
    // The state is the title, so it is not said twice
    expect(w.get('[data-test=plan-name]').text()).toBe(t.provider.membership.states.ACTIVE)
    expect(w.find('.plan-state').exists()).toBe(false)
    expect(w.text()).toContain(t.provider.membership.sources.APP_STORE)
    expect(w.text()).toContain(t.provider.membership.autoRenewOn)
    expect(w.find('[data-test=buy-text]').text()).toBe('Üyelik Kursbul uygulamasından (iOS / Android) alınır.')
    expect(w.find('button').exists()).toBe(false)
    expect(w.text()).not.toMatch(/TL|₺/)
    expect(w.find('[data-test=pre-launch]').exists()).toBe(false)
  })

  it('shows no badge without a plan', async () => {
    vi.mocked(providerApi.membership).mockResolvedValue(membership({ state: 'NONE', planCode: 'STARTER', expiresAt: null, source: null, autoRenew: null }) as never)
    const w = await mountPage()
    expect(w.find('[data-test=plan-badge]').exists()).toBe(false)
    expect(w.get('[data-test=plan-name]').text()).toBe(t.provider.membership.states.NONE)
  })

  it('lists what each plan includes and marks the own column', async () => {
    vi.mocked(providerApi.membership).mockResolvedValue(membership({ planCode: 'STARTER' }) as never)
    const w = await mountPage()
    expect(w.findAll('[data-test=compare-row]')).toHaveLength(PLAN_FEATURES.length)
    const dues = w.findAll('[data-test=compare-row]').find((r) => r.text().startsWith('Aidat'))!
    expect(dues.findAll('td').map((c) => c.text())).toEqual(['Yok', 'Var'])
    const heads = w.findAll('[data-test=compare] thead th')
    expect(heads[1]!.text()).toContain('Planınız')
    expect(heads[2]!.text()).not.toContain('Planınız')
  })

  it('shows a plan in its free month with its name on the badge, "Ücretsiz ay" as the title, the end of the free month, and no pre-launch banner', async () => {
    vi.mocked(providerApi.membership).mockResolvedValue(membership({ state: 'ACTIVE', planCode: 'STARTER', enforce: false, freeTrial: true, expiresAt: '2026-12-20T09:00:00Z', source: 'APP_STORE', autoRenew: true }) as never)
    const w = await mountPage()
    expect(w.find('[data-test=pre-launch]').exists()).toBe(false)
    expect(w.find('[data-test=free-note]').exists()).toBe(false)
    expect(w.get('[data-test=plan-badge]').text()).toBe('Başlangıç')
    expect(w.find('[data-test=plan-name]').text()).toBe('Ücretsiz ay')
    expect(w.get('[data-test=plan-card]').classes()).not.toContain('pro')
    expect(w.find('[data-test=plan-end]').text()).toContain('Ücretsiz ay')
    expect(w.text()).not.toContain('lansmandan sonra')
    expect(w.find('[data-test=compare]').classes()).toContain('table-lined')
    expect(w.get('[data-test=compare] thead th.pro-col').text()).toBe(t.provider.membership.planNames.PRO)
    // The free month is part of the plan: the Başlangıç column is marked as theirs.
    expect(w.get('[data-test=compare] thead .own').classes()).toContain('starter-col')
  })

  it('has the same membership keys in English', async () => {
    const { en } = await import('@/i18n/en')
    expect(Object.keys(en.membership.features).sort()).toEqual(Object.keys(t.membership.features).sort())
    expect(JSON.stringify(en.membership)).not.toContain('Kurum')
  })
})
