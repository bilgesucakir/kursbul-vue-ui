import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { providerApi } from '@/api/providers'
import { currentProvider } from '@/panel/currentProvider'
import { setLang, t } from '@/i18n'
import ProviderNewView from './ProviderNewView.vue'
import SettingsView from './SettingsView.vue'
import TeamView from './TeamView.vue'

vi.mock('@/api/providers', () => {
  const fns: Record<string, ReturnType<typeof vi.fn>> = {}
  return { providerApi: new Proxy({}, { get: (_t, k: string) => (fns[k] ??= vi.fn(async () => [])) }) }
})
vi.mock('@/api/auth', () => ({ accountApi: { get: vi.fn(async () => ({ hasPassword: true })) }, authApi: {} }))

setLang('tr')

// jsdom has no modal dialog: a minimal stand-in
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
}

async function mountAt(path: string, view: object) {
  const page = { template: '<div />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/panel', component: page }, { path: '/panel/new', component: view }, { path: '/panel/provider/team', component: view }, { path: '/panel/provider/settings', component: view }, { path: '/panel/provider', component: page }],
  })
  await router.push(path)
  await router.isReady()
  const w = mount(view, { global: { plugins: [router] } })
  await flushPromises()
  return { w, router }
}

function setProvider(role: 'OWNER' | 'STAFF' | null) {
  currentProvider.state.providers = role === null ? [] : [{ id: 'p1', name: 'Demo', myRole: role }]
  currentProvider.state.selectedId = role === null ? null : 'p1'
}

beforeEach(() => vi.clearAllMocks())

describe('/panel/new (the only place for an invitation code)', () => {
  it('a manager without a kurum sees "Davet kodum var"', async () => {
    setProvider(null)
    const { w, router } = await mountAt('/panel/new', ProviderNewView)
    expect(w.text()).toContain(t.provider.created.haveCode)
    expect(router.currentRoute.value.path).toBe('/panel/new')
  })

  for (const role of ['OWNER', 'STAFF'] as const) {
    it(`a ${role} who already has a kurum is sent to /panel and sees no code field`, async () => {
      setProvider(role)
      const { w, router } = await mountAt('/panel/new', ProviderNewView)
      expect(router.currentRoute.value.path).toBe('/panel')
      expect(w.text()).not.toContain(t.provider.created.haveCode)
      expect(w.find('input').exists()).toBe(false)
    })
  }
})

describe('owner-only pages', () => {
  it('staff see only a short note on Ekip and nothing is requested', async () => {
    setProvider('STAFF')
    const { w } = await mountAt('/panel/provider/team', TeamView)
    expect(w.text()).toContain(t.provider.team.ownerOnlyTitle)
    expect(providerApi.members).not.toHaveBeenCalled()
    expect(w.text()).not.toContain(t.provider.team.invite)
  })

  it('staff see no delete form on Ayarlar', async () => {
    setProvider('STAFF')
    const { w } = await mountAt('/panel/provider/settings', SettingsView)
    expect(w.text()).toContain(t.provider.settings.ownerOnly)
    expect(w.find('[data-test="delete-open"]').exists()).toBe(false)
  })

  it('the owner sees only the "Kurumu sil" button on Ayarlar; the password is asked in a dialog', async () => {
    setProvider('OWNER')
    const { w } = await mountAt('/panel/provider/settings', SettingsView)
    expect(w.find('form').exists()).toBe(false)
    expect(w.find('dialog[open]').exists()).toBe(false)
    expect(w.text()).not.toContain('yayından kaldırmak')
    await w.get('[data-test="delete-open"]').trigger('click')
    await flushPromises()
    expect(w.find('dialog[open] input[type=password]').exists()).toBe(true)
  })

  it('deletes the kurum with the password typed in the dialog', async () => {
    setProvider('OWNER')
    vi.mocked(providerApi.remove).mockResolvedValueOnce(undefined as never)
    const { w } = await mountAt('/panel/provider/settings', SettingsView)
    await w.get('[data-test="delete-open"]').trigger('click')
    await flushPromises()
    await w.get('[data-test="reauth-input"]').setValue('secret-pass')
    await w.get('[data-test="reauth-input"]').trigger('keydown.enter')
    await flushPromises()
    expect(providerApi.remove).toHaveBeenCalledWith('p1', { password: 'secret-pass' })
  })
})

describe('team: the invite form', () => {
  it('asks the role in a dropdown and has a "Davet gönder" button with an icon (one button size)', async () => {
    setProvider('OWNER')
    vi.mocked(providerApi.members).mockResolvedValueOnce([] as never)
    vi.mocked(providerApi.membership).mockResolvedValueOnce({ enforce: false, entitlements: [] } as never)
    const { w } = await mountAt('/panel/provider/team', TeamView)
    await w.findAll('button').find((b) => b.text() === t.provider.team.invite)!.trigger('click')
    const select = w.get('[data-test="invite-role"]')
    expect(select.element.tagName).toBe('SELECT')
    expect(select.findAll('option').map((o) => o.text())).toEqual([t.provider.roles.STAFF, t.provider.roles.OWNER])
    expect(w.find('input[type=radio]').exists()).toBe(false)
    const send = w.get('form button[type=submit]')
    expect(send.classes()).not.toContain('small')
    expect(send.find('svg').exists()).toBe(true)
  })
})

describe('role labels', () => {
  it('come from i18n in both languages, and the account type reads "Kurum hesabı"', async () => {
    const { en } = await import('@/i18n/en')
    const { tr } = await import('@/i18n/tr')
    expect(tr.provider.roles).toEqual({ OWNER: 'Kurum yöneticisi', STAFF: 'Kurum çalışanı' })
    expect(en.provider.roles).toEqual({ OWNER: 'Provider manager', STAFF: 'Provider staff' })
    expect(tr.common.typeProvider).toBe('Kurum hesabı')
    expect(en.common.typeProvider).toBe('Provider account')
    expect(JSON.stringify(en)).not.toMatch(/Kurum (manager|staff)/)
  })

  it('the team page shows the label from i18n, not the API value', async () => {
    setProvider('OWNER')
    vi.mocked(providerApi.members).mockResolvedValueOnce([{ accountId: 'a1', firstName: 'Ayşe', lastName: 'K', email: 'a@b.co', role: 'STAFF', joinedAt: '2026-12-01T00:00:00Z' }] as never)
    vi.mocked(providerApi.membership).mockResolvedValueOnce({ enforce: false, entitlements: [] } as never)
    const { w } = await mountAt('/panel/provider/team', TeamView)
    expect(w.text()).toContain(t.provider.roles.STAFF)
    expect(w.text()).not.toContain('STAFF')
  })
})

describe('team: the only owner', () => {
  const owner = { accountId: 'a1', firstName: 'Ayşe', lastName: 'K', email: 'a@b.co', role: 'OWNER', joinedAt: '2026-12-01T00:00:00Z' }
  const staff = { accountId: 'a2', firstName: 'Can', lastName: 'D', email: 'c@d.co', role: 'STAFF', joinedAt: '2026-12-01T00:00:00Z' }
  const plan = { enforce: false, entitlements: [] }

  it('has no "Rolü değiştir" button, but staff keep theirs', async () => {
    setProvider('OWNER')
    vi.mocked(providerApi.members).mockResolvedValueOnce([owner, staff] as never)
    vi.mocked(providerApi.membership).mockResolvedValueOnce(plan as never)
    const { w } = await mountAt('/panel/provider/team', TeamView)
    const buttons = w.findAll('.person button').map((b) => b.text())
    expect(buttons.filter((x) => x === t.provider.team.changeRole)).toHaveLength(1)
    expect(w.text()).not.toContain('Ekip üyeleri')
    expect(w.text()).not.toContain('Lansmana')
  })

  it('a second owner gets the button back for both owners', async () => {
    setProvider('OWNER')
    vi.mocked(providerApi.members).mockResolvedValueOnce([owner, { ...staff, role: 'OWNER' }] as never)
    vi.mocked(providerApi.membership).mockResolvedValueOnce(plan as never)
    const { w } = await mountAt('/panel/provider/team', TeamView)
    expect(w.findAll('.person button').filter((b) => b.text() === t.provider.team.changeRole)).toHaveLength(2)
  })
})
