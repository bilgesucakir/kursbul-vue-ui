import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import type { Account } from '@/api/types'
import { accountContextKey } from '@/account/context'
import type { AccountContext } from '@/account/context'
import { accountApi } from '@/api/auth'
import { referenceApi } from '@/api/reference'
import { session } from '@/auth/session'
import { setLang } from '@/i18n'
import AccountProfileView from './AccountProfileView.vue'

vi.mock('@/api/auth', () => ({ authApi: {}, accountApi: { get: vi.fn(), updateProfile: vi.fn() } }))
vi.mock('@/api/reference', () => ({ referenceApi: { cities: vi.fn(), districts: vi.fn(), neighborhoods: vi.fn() } }))
setLang('tr')

const account = (over: Partial<Account> = {}): Account => ({
  id: 'acc-1', accountType: 'USER', email: 'a@b.co', emailVerified: true, firstName: 'Ayşe', lastName: 'Kaya', phone: null, birthDate: '1990-05-14', status: 'ACTIVE',
  hasPassword: true, homeCityId: 35, homeDistrictId: 1, homeNeighborhoodId: 7, language: 'TR', createdAt: '2026-12-01T10:00:00Z', ...over,
})
const notify = vi.fn()
async function open(over: Partial<Account> = {}) {
  const ctx: AccountContext = { account: ref(account(over)), setAccount: vi.fn(), reload: vi.fn(), notify }
  const w = mount(AccountProfileView, { global: { provide: { [accountContextKey as symbol]: ctx }, stubs: { RouterLink: true, AppearanceSection: true } } })
  await flushPromises()
  return w
}

beforeEach(() => {
  vi.clearAllMocks()
  session.state.accountId = 'acc-1'
  vi.mocked(referenceApi.cities).mockResolvedValue([{ id: 34, name: 'İstanbul' }, { id: 35, name: 'İzmir' }] as never)
  vi.mocked(referenceApi.districts).mockResolvedValue([{ id: 1, name: 'Bornova' }] as never)
  vi.mocked(referenceApi.neighborhoods).mockResolvedValue([{ id: 7, name: 'Erzene' }] as never)
  vi.mocked(accountApi.updateProfile).mockImplementation(async () => account() as never)
})

describe('Profil', () => {
  it('shows the birth date and saves the place and the email language', async () => {
    const w = await open()
    expect(w.get('[data-test=birth-date]').text()).toContain('1990')
    await w.get('[data-test=language]').setValue('EN')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(accountApi.updateProfile).toHaveBeenCalledWith('acc-1', expect.objectContaining({ homeCityId: 35, homeDistrictId: 1, homeNeighborhoodId: 7, language: 'EN' }))
  })

  it('a new city clears the district, and is not saved without one; no city at all is fine', async () => {
    const w = await open()
    const city = w.get('[data-test=home] select')
    await city.setValue(34)
    await w.get('form').trigger('submit')
    expect(accountApi.updateProfile).not.toHaveBeenCalled()
    expect(w.text()).toContain('İl ile birlikte ilçe de seçin.')
    await city.setValue('')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(accountApi.updateProfile).toHaveBeenCalledWith('acc-1', expect.objectContaining({ homeCityId: null, homeDistrictId: null, homeNeighborhoodId: null }))
  })

  it('a kurum account has no place to choose; what it had is kept', async () => {
    const w = await open({ accountType: 'PROVIDER_MANAGER' })
    expect(w.find('[data-test=home]').exists()).toBe(false)
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(accountApi.updateProfile).toHaveBeenCalledWith('acc-1', expect.objectContaining({ homeCityId: 35, homeDistrictId: 1, homeNeighborhoodId: 7 }))
  })
})
