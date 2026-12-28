import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import type { Account } from '@/api/types'
import { ApiError } from '@/api/client'
import { accountContextKey } from '@/account/context'
import type { AccountContext } from '@/account/context'
import { notificationApi } from '@/api/courseSpace'
import { session } from '@/auth/session'
import { setLang } from '@/i18n'
import AccountNotificationsView from './AccountNotificationsView.vue'

// Never a real server: the API modules are replaced.
vi.mock('@/api/auth', () => ({
  authApi: { refresh: vi.fn(), logout: vi.fn(), login: vi.fn() },
  accountApi: { get: vi.fn() },
}))
vi.mock('@/api/courseSpace', () => ({ notificationApi: { preferences: vi.fn(), savePreferences: vi.fn() } }))

setLang('tr')

const notify = vi.fn()

function mountView(accountType: Account['accountType'] = 'USER') {
  const ctx: AccountContext = { account: ref({ accountType } as Account), setAccount: vi.fn(), reload: vi.fn(), notify }
  return mount(AccountNotificationsView, { global: { provide: { [accountContextKey as symbol]: ctx } } })
}

const pref = (type: string, channel: string, enabled: boolean) => ({ type, channel, enabled })
// The API lists every type on both channels; the page shows the EMAIL switches that do something and one PUSH switch.
const all = [
  pref('APPLICATION_STATUS', 'EMAIL', true), pref('APPLICATION_STATUS', 'PUSH', true),
  pref('TRYOUT_INVITE', 'EMAIL', false), pref('NEW_APPLICATION', 'EMAIL', true),
  pref('NEW_MESSAGE', 'EMAIL', true), pref('NEW_ANNOUNCEMENT', 'EMAIL', true), pref('NEW_COURSE_MATCH', 'EMAIL', false), pref('NEW_COURSE_MATCH', 'PUSH', false),
  pref('DUES_REMINDER', 'EMAIL', true), pref('DUES_REMINDER', 'PUSH', true),
]

beforeEach(() => {
  vi.clearAllMocks()
  session.state.accountId = 'acc-1'
  vi.mocked(notificationApi.preferences).mockResolvedValue({ preferences: all } as never)
  vi.mocked(notificationApi.savePreferences).mockResolvedValue({ preferences: all } as never)
})

describe('Bildirimler (account)', () => {
  it('shows the four email switches and the weekly phone notice of a user as tick boxes with their state, and the notes', async () => {
    const w = await mountAndWait()
    const labels = w.findAll('label.check')
    expect(labels).toHaveLength(5)
    expect(w.find('[data-test=switch-APPLICATION_STATUS] input').element).toHaveProperty('checked', true)
    expect(w.find('[data-test=switch-TRYOUT_INVITE] input').element).toHaveProperty('checked', false)
    expect(w.find('[data-test=switch-NEW_MESSAGE]').exists()).toBe(true)
    expect(w.find('[data-test=switch-NEW_APPLICATION]').exists()).toBe(false)
    expect(w.text()).toContain('Uygulama içi bildirimler her zaman gelir.')
    expect(w.text()).toContain('Güvenlik e-postaları')
    expect(w.text()).toContain('Telefon bildirimleri')
    expect(w.find('[data-test=switch-NEW_COURSE_MATCH] input').element).toHaveProperty('checked', false)
    expect(labels.map((l) => l.text())).toEqual(['Başvuru durum değişiklikleri', 'Seçmeler', 'Yeni mesaj', 'Aidat hatırlatmaları', 'İlgilendiğim branşlarda yeni kurslar'])
  })

  it('sends only the listed switches, with the changes made', async () => {
    const w = await mountAndWait()
    expect(w.find('[data-test=save]').attributes('disabled')).toBeDefined()
    await w.find('[data-test=switch-TRYOUT_INVITE] input').setValue(true)
    await w.find('[data-test=switch-APPLICATION_STATUS] input').setValue(false)
    await w.find('[data-test=switch-NEW_COURSE_MATCH] input').setValue(true)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(notificationApi.savePreferences).toHaveBeenCalledTimes(1)
    expect(notificationApi.savePreferences).toHaveBeenCalledWith('acc-1', [
      { type: 'APPLICATION_STATUS', channel: 'EMAIL', enabled: false },
      { type: 'TRYOUT_INVITE', channel: 'EMAIL', enabled: true },
      { type: 'NEW_MESSAGE', channel: 'EMAIL', enabled: true },
      { type: 'DUES_REMINDER', channel: 'EMAIL', enabled: true },
      { type: 'NEW_COURSE_MATCH', channel: 'PUSH', enabled: true },
    ])
    expect(notify).toHaveBeenLastCalledWith({ kind: 'success', text: 'Bildirim ayarlarınız kaydedildi.' })
  })

  it('gives a provider manager the manager switches (no fee reminders) and sends only those', async () => {
    const w = await mountAndWait('PROVIDER_MANAGER')
    expect(w.findAll('label.check')).toHaveLength(3)
    expect(w.find('[data-test=switch-NEW_APPLICATION]').exists()).toBe(true)
    expect(w.find('[data-test=switch-TRYOUT_INVITE]').exists()).toBe(false)
    await w.find('[data-test=switch-NEW_MESSAGE] input').setValue(false)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(notificationApi.savePreferences).toHaveBeenCalledWith('acc-1', [
      { type: 'NEW_APPLICATION', channel: 'EMAIL', enabled: true },
      { type: 'APPLICATION_STATUS', channel: 'EMAIL', enabled: true },
      { type: 'NEW_MESSAGE', channel: 'EMAIL', enabled: false },
    ])
  })

  it('treats a switch the API does not list as on', async () => {
    vi.mocked(notificationApi.preferences).mockResolvedValue({ preferences: [] } as never)
    const w = await mountAndWait()
    expect(w.find('[data-test=switch-TRYOUT_INVITE] input').element).toHaveProperty('checked', true)
  })

  it('shows the error from a failed save', async () => {
    vi.mocked(notificationApi.savePreferences).mockRejectedValue(new ApiError(0, 'NETWORK', ''))
    const w = await mountAndWait()
    await w.find('[data-test=switch-TRYOUT_INVITE] input').setValue(true)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(notify).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'error' }))
  })

  async function mountAndWait(type: Account['accountType'] = 'USER') {
    const w = mountView(type)
    await flushPromises()
    return w
  }
})
