import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Account } from '@/api/types'
import { accountContextKey } from '@/account/context'
import type { AccountContext } from '@/account/context'
import { setLang, t } from '@/i18n'
import { accountApi } from '@/api/auth'
import { session } from '@/auth/session'
import { takeFlash } from '@/auth/flash'
import AccountMenu from './AccountMenu.vue'
import PasswordForm from './PasswordForm.vue'

// Never a real server: the whole API module is replaced.
vi.mock('@/api/auth', () => ({
  authApi: { refresh: vi.fn(), logout: vi.fn(), login: vi.fn() },
  accountApi: { get: vi.fn(), changePassword: vi.fn() },
}))

setLang('tr')

function makeRouter() {
  const page = { template: '<div />' }
  return createRouter({
    history: createMemoryHistory(),
    routes: ['/', '/login', '/account', '/account/interests', '/account/blocked', '/account/security', '/account/logins', '/account/data'].map((path) => ({ path, component: page })),
  })
}

describe('AccountMenu', () => {
  it('shows every section with its link and marks the current one', async () => {
    session.state.accountType = 'PROVIDER_MANAGER'
    const router = makeRouter()
    await router.push('/account/security')
    await router.isReady()
    const w = mount(AccountMenu, { global: { plugins: [router] } })

    const links = w.findAll('a').map((a) => ({ text: a.text(), href: a.attributes('href'), current: a.attributes('aria-current') }))
    expect(links).toEqual([
      { text: t.account.menu.profile, href: '/account', current: undefined },
      { text: t.notifications.accountMenu, href: '/account/notifications', current: undefined },
      { text: t.account.menu.security, href: '/account/security', current: 'page' },
      { text: t.account.menu.logins, href: '/account/logins', current: undefined },
      { text: t.account.menu.data, href: '/account/data', current: undefined },
    ])
    expect(w.find('nav').attributes('aria-label')).toBe(t.account.menuLabel)
  })

  it('shows İlgi alanları after Profil for a USER account only', async () => {
    session.state.accountType = 'USER'
    const router = makeRouter()
    await router.push('/account/interests')
    await router.isReady()
    const w = mount(AccountMenu, { global: { plugins: [router] } })
    const links = w.findAll('a').map((a) => ({ text: a.text(), href: a.attributes('href'), current: a.attributes('aria-current') }))
    expect(links[1]).toEqual({ text: t.account.menu.interests, href: '/account/interests', current: 'page' })
    expect(links).toHaveLength(7)
    expect(links.find((l) => l.href === '/account/blocked')?.text).toBe(t.chatEntry.blocked.title)
    session.state.accountType = null
  })
})

describe('PasswordForm', () => {
  const notify = vi.fn()
  const ctx: AccountContext = { account: ref<Account | null>(null), setAccount: vi.fn(), reload: vi.fn(), notify }

  async function mountForm(hasPassword = true) {
    const router = makeRouter()
    await router.push('/account/security')
    await router.isReady()
    const w = mount(PasswordForm, {
      props: { hasPassword },
      global: { plugins: [router], provide: { [accountContextKey as symbol]: ctx } },
    })
    return { w, router }
  }

  beforeEach(() => {
    vi.clearAllMocks()
    session.state.accountId = 'acc-1'
    takeFlash()
  })

  it('shows a field error for an invalid new password and sends nothing', async () => {
    const { w } = await mountForm()
    const inputs = w.findAll('input')
    await inputs[0]!.setValue('old-password-1')
    await inputs[1]!.setValue('short') // too short, no digit
    await w.find('form').trigger('submit')

    expect(w.text()).toContain(t.validation.passwordWeak)
    expect(inputs[1]!.attributes('aria-invalid')).toBe('true')
    expect(accountApi.changePassword).not.toHaveBeenCalled()
  })

  it('asks for the current password', async () => {
    const { w } = await mountForm()
    await w.findAll('input')[1]!.setValue('a-long-enough-pass1')
    await w.find('form').trigger('submit')
    expect(w.text()).toContain(t.account.password.currentRequired)
    expect(accountApi.changePassword).not.toHaveBeenCalled()
  })

  it('after a change the API has ended every session: forget it and go to the login page', async () => {
    vi.mocked(accountApi.changePassword).mockResolvedValue(undefined)
    const { w, router } = await mountForm()
    const inputs = w.findAll('input')
    await inputs[0]!.setValue('old-password-1')
    await inputs[1]!.setValue('new-password-22')
    await w.find('form').trigger('submit')
    await flushPromises()

    expect(accountApi.changePassword).toHaveBeenCalledWith('acc-1', { currentPassword: 'old-password-1', newPassword: 'new-password-22' })
    expect(session.state.accountId).toBeNull()
    expect(router.currentRoute.value.path).toBe('/login')
    expect(takeFlash()).toBe('passwordChanged')
  })

  it('explains instead of showing a form when the account has no password', async () => {
    const { w } = await mountForm(false)
    expect(w.find('form').exists()).toBe(false)
    expect(w.text()).toContain(t.account.password.none)
  })
})
