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
  state: 'ACTIVE', planCode: 'PRO', freePeriodEndsAt: null, expiresAt: '2027-01-06T09:00:00Z', source: 'APP_STORE', autoRenew: true,
  purchasedByYou: false, entitlements: [{ key: 'MAX_COURSES', enabled: true, limit: null, used: 7 }], enforce: true, purchaseHint: 'app', ...over,
})

async function mountPage() {
  currentProvider.state.providers = [{ id: 'p1', name: 'Demo', myRole: 'OWNER' }]
  currentProvider.state.selectedId = 'p1'
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/panel/provider/membership', component: MembershipView }] })
  await router.push('/panel/provider/membership')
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
    expect(w.text()).toContain('Profesyonel')
    expect(w.text()).toContain(t.provider.membership.sources.APP_STORE)
    expect(w.text()).toContain(t.provider.membership.autoRenewOn)
    expect(w.find('[data-test=buy-text]').text()).toBe('Üyelik Kursbul uygulamasından (iOS / Android) alınır.')
    expect(w.find('button').exists()).toBe(false)
    expect(w.text()).not.toMatch(/TL|₺/)
    expect(w.find('[data-test=pre-launch]').exists()).toBe(false)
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

  it('shows the plan as a card with the name and the end date, and no pre-launch banner or free-period note', async () => {
    vi.mocked(providerApi.membership).mockResolvedValue(membership({ state: 'FREE_PERIOD', planCode: 'FREE_PERIOD', enforce: false, freePeriodEndsAt: '2026-12-20T09:00:00Z', expiresAt: null, source: 'FREE_PERIOD', autoRenew: null }) as never)
    const w = await mountPage()
    expect(w.find('[data-test=pre-launch]').exists()).toBe(false)
    expect(w.find('[data-test=free-note]').exists()).toBe(false)
    expect(w.find('[data-test=plan-name]').text()).toBe('Ücretsiz dönem')
    expect(w.find('[data-test=plan-end]').text()).toContain('tarihinde bitiyor')
    expect(w.text()).not.toContain('lansmandan sonra')
    expect(w.find('[data-test=compare]').classes()).toContain('table-lined')
    expect(w.get('[data-test=compare] thead th.pro-col').text()).toBe(t.provider.membership.planNames.PRO)
    expect(w.find('[data-test=compare] thead .own').exists()).toBe(false)
  })

  it('has the same membership keys in English', async () => {
    const { en } = await import('@/i18n/en')
    expect(Object.keys(en.membership.features).sort()).toEqual(Object.keys(t.membership.features).sort())
    expect(JSON.stringify(en.membership)).not.toContain('Kurum')
  })
})
