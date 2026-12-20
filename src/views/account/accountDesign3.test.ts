import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Account } from '@/api/types'
import { accountApi } from '@/api/auth'
import { session } from '@/auth/session'
import { setLang, t } from '@/i18n'
import { router as appRouter } from '@/router'
import AccountShellView from './AccountShellView.vue'

// Never a real server.
vi.mock('@/api/auth', () => ({ authApi: { refresh: vi.fn(), logout: vi.fn(), login: vi.fn() }, accountApi: { get: vi.fn() } }))

setLang('tr')

const ACCOUNT_PATHS = ['/account', '/account/notifications', '/account/interests', '/account/blocked', '/account/security', '/account/logins', '/account/data']

async function mountShell(path: string, type: 'USER' | 'PROVIDER_MANAGER' = 'USER') {
  session.state.accountId = 'acc1'
  session.state.accountType = type
  vi.mocked(accountApi.get).mockResolvedValue({ id: 'acc1', accountType: type, email: 'ayse@example.com', firstName: 'Ayşe', lastName: 'Yılmaz' } as Account)
  const page = { template: '<p data-test="child">section</p>' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/account', component: AccountShellView, meta: { design3: true }, children: ACCOUNT_PATHS.map((p) => ({ path: p.replace('/account', '').replace(/^\//, ''), component: page })) }],
  })
  await router.push(path)
  await router.isReady()
  const w = mount({ template: '<RouterView />' }, { global: { plugins: [router] } })
  await flushPromises()
  return w
}

beforeEach(() => vi.clearAllMocks())

describe('Profilim on Design 3.0', () => {
  it('every account route has design3 in its meta (children inherit it from /account)', () => {
    for (const p of ACCOUNT_PATHS) expect(appRouter.resolve(p).meta.design3, p).toBe(true)
  })

  it('the shell wears .d3-theme with the navy band, the title and the person', async () => {
    const w = await mountShell('/account/security')
    expect(w.find('.d3-theme.d3-page').exists()).toBe(true)
    expect(w.find('.band.d3-band').exists()).toBe(true)
    expect(w.find('.band h1').text()).toBe(t.account.title)
    expect(w.find('[data-test=account-who]').text()).toContain('Ayşe Yılmaz')
    expect(w.find('.avatar').text()).toBe('AY')
    expect(w.find('[data-test=child]').exists()).toBe(true)
  })

  it('the tabs are pills on the band and only the current one is marked', async () => {
    const w = await mountShell('/account/logins')
    const links = w.findAll('.band nav a')
    expect(links.map((a) => a.text())).toEqual([
      t.account.menu.profile, t.account.menu.interests, t.notifications.accountMenu, t.chatEntry.blocked.title,
      t.account.menu.security, t.account.menu.logins, t.account.menu.data,
    ])
    expect(links.filter((a) => a.attributes('aria-current') === 'page').map((a) => a.text())).toEqual([t.account.menu.logins])
  })

  it('a provider manager does not get the interests and blocked tabs', async () => {
    const w = await mountShell('/account', 'PROVIDER_MANAGER')
    const labels = w.findAll('.band nav a').map((a) => a.text())
    expect(labels).not.toContain(t.account.menu.interests)
    expect(labels).not.toContain(t.chatEntry.blocked.title)
    expect(labels).toHaveLength(5)
  })
})
