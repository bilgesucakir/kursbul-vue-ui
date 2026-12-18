import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import type { Account, Branch, CourseType } from '@/api/types'
import { ApiError } from '@/api/client'
import { accountContextKey } from '@/account/context'
import type { AccountContext } from '@/account/context'
import { accountApi } from '@/api/auth'
import { referenceApi } from '@/api/reference'
import { session } from '@/auth/session'
import { setLang, t } from '@/i18n'
import AccountInterestsView from './AccountInterestsView.vue'

// Never a real server: the API modules are replaced.
vi.mock('@/api/auth', () => ({
  authApi: { refresh: vi.fn(), logout: vi.fn(), login: vi.fn() },
  accountApi: { get: vi.fn(), branchInterests: vi.fn(), setBranchInterests: vi.fn() },
}))
vi.mock('@/api/reference', () => ({ referenceApi: { branches: vi.fn() } }))

setLang('tr')

const branch = (id: number, type: CourseType, nameTr: string, nameEn: string): Branch => ({
  id, slug: `b${id}`, categoryId: 1, type, nameTr, nameEn, featured: false, subBranches: [],
})

const ALL: Branch[] = [
  branch(1, 'SPORTS', 'Yüzme', 'Swimming'),
  branch(2, 'SPORTS', 'Basketbol', 'Basketball'),
  branch(3, 'MUSIC', 'Gitar', 'Guitar'),
  branch(4, 'ART', 'İllüstrasyon', 'Illustration'),
]
// 21 sports branches to hit the limit
const MANY: Branch[] = Array.from({ length: 21 }, (_, i) => branch(100 + i, 'SPORTS', `Branş ${i + 1}`, `Branch ${i + 1}`))

const notify = vi.fn()

function mountView(accountType: Account['accountType'] = 'USER') {
  const ctx: AccountContext = {
    account: ref({ accountType } as Account),
    setAccount: vi.fn(),
    reload: vi.fn(),
    notify,
  }
  return mount(AccountInterestsView, { global: { provide: { [accountContextKey as symbol]: ctx } } })
}

/** Mounts, waits for the load and presses "İlgi alanları ekle": the picker is closed until then. */
async function mountOpen() {
  const w = mountView()
  await flushPromises()
  await w.get('[data-test="add"]').trigger('click')
  return w
}

function stubReference(all: Branch[]) {
  vi.mocked(referenceApi.branches).mockImplementation(async (type) => all.filter((b) => b.type === type))
}

const interest = (b: Branch) => ({ id: b.id, slug: b.slug, nameTr: b.nameTr, nameEn: b.nameEn, type: b.type })

beforeEach(() => {
  vi.clearAllMocks()
  setLang('tr')
  session.state.accountId = 'acc-1'
  stubReference(ALL)
  vi.mocked(accountApi.branchInterests).mockResolvedValue([interest(ALL[1]!)])
})

describe('AccountInterestsView', () => {
  it('shows the chosen ones as one comma separated line and keeps the picker closed until "İlgi alanları ekle"', async () => {
    vi.mocked(accountApi.branchInterests).mockResolvedValue([interest(ALL[0]!), interest(ALL[1]!)])
    const w = mountView()
    await flushPromises()
    expect(w.get('[data-test="chosen"]').text()).toBe('Basketbol, Yüzme')
    expect(w.get('[data-test="add"]').text()).toBe(t.account.interests.add)
    expect(w.find('input[type="search"]').exists()).toBe(false)
    expect(w.find('fieldset').exists()).toBe(false)
    expect(w.find('[data-test="count"]').exists()).toBe(false)
    await w.get('[data-test="add"]').trigger('click')
    expect(w.find('input[type="search"]').exists()).toBe(true)
    expect(w.findAll('fieldset').length).toBeGreaterThan(0)
    await w.get('[data-test="done"]').trigger('click')
    expect(w.find('fieldset').exists()).toBe(false)
    expect(w.get('[data-test="chosen"]').text()).toBe('Basketbol, Yüzme')
  })

  it('says so when nothing is chosen, with the same button', async () => {
    vi.mocked(accountApi.branchInterests).mockResolvedValue([])
    const w = mountView()
    await flushPromises()
    expect(w.get('[data-test="none"]').text()).toBe(t.account.interests.none)
    expect(w.find('[data-test="add"]').exists()).toBe(true)
    expect(w.find('[data-test="save-text"]').exists()).toBe(false)
  })

  it('keeps Kaydet under the text when Bitti closes the picker with an unsaved change', async () => {
    const w = await mountOpen()
    await w.get('[data-test="group-MUSIC"] input').setValue(true)
    await w.get('[data-test="done"]').trigger('click')
    expect(w.get('[data-test="chosen"]').text()).toBe('Basketbol, Gitar')
    vi.mocked(accountApi.setBranchInterests).mockResolvedValue([interest(ALL[1]!), interest(ALL[2]!)])
    await w.get('[data-test="save-text"]').trigger('click')
    await flushPromises()
    expect(accountApi.setBranchInterests).toHaveBeenCalledWith('acc-1', [2, 3])
    expect(w.find('[data-test="save-text"]').exists()).toBe(false)
  })

  it('shows the branches grouped by course type, with the saved ones ticked and the count', async () => {
    const w = mountView()
    expect(w.find('[role="status"]').exists()).toBe(true) // skeleton while loading
    await flushPromises()
    await w.get('[data-test="add"]').trigger('click')

    const legends = w.findAll('legend').map((l) => l.text())
    expect(legends).toEqual([t.courses.types.SPORTS, t.courses.types.ART, t.courses.types.MUSIC]) // the app's order, EDUCATION and CRAFTS empty
    const sports = w.get('[data-test="group-SPORTS"]').findAll('label').map((l) => l.text())
    expect(sports).toEqual(['Basketbol', 'Yüzme']) // Turkish alphabet
    const boxes = w.findAll('input[type="checkbox"]')
    expect(boxes.filter((b) => (b.element as HTMLInputElement).checked)).toHaveLength(1)
    expect(w.get('[data-test="count"]').text()).toBe('1 / 20 seçildi')
    expect(w.get('button[type="submit"]').attributes('disabled')).toBeDefined() // nothing changed yet
    expect(accountApi.branchInterests).toHaveBeenCalledWith('acc-1')
  })

  it('uses the English names in English', async () => {
    setLang('en')
    const w = await mountOpen()
    expect(w.get('[data-test="group-SPORTS"]').findAll('label').map((l) => l.text())).toEqual(['Basketball', 'Swimming'])
  })

  it('saves the whole new set with one PUT, shows the success message and disables Kaydet again', async () => {
    vi.mocked(accountApi.setBranchInterests).mockResolvedValue([interest(ALL[1]!), interest(ALL[2]!)])
    const w = await mountOpen()
    await w.get('[data-test="group-MUSIC"] input').setValue(true)
    expect(w.get('[data-test="count"]').text()).toBe('2 / 20 seçildi')
    expect(w.get('button[type="submit"]').attributes('disabled')).toBeUndefined()

    await w.get('form').trigger('submit')
    await flushPromises()
    expect(accountApi.setBranchInterests).toHaveBeenCalledTimes(1)
    expect(accountApi.setBranchInterests).toHaveBeenCalledWith('acc-1', [2, 3])
    expect(notify).toHaveBeenLastCalledWith({ kind: 'success', text: t.account.interests.saved })
    expect(w.find('form').exists()).toBe(false) // the picker closes after saving
    expect(w.get('[data-test="chosen"]').text()).toBe('Basketbol, Gitar')
  })

  it('does not call the API when nothing changed, also after ticking and unticking again', async () => {
    const w = await mountOpen()
    const music = w.get('[data-test="group-MUSIC"] input')
    await music.setValue(true)
    await music.setValue(false)
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(accountApi.setBranchInterests).not.toHaveBeenCalled()
  })

  it('can clear the whole set (an empty list is sent)', async () => {
    vi.mocked(accountApi.setBranchInterests).mockResolvedValue([])
    const w = await mountOpen()
    await w.get('[data-test="group-SPORTS"] input:checked').setValue(false)
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(accountApi.setBranchInterests).toHaveBeenCalledWith('acc-1', [])
  })

  it('shows the API error in words and keeps the choice', async () => {
    vi.mocked(accountApi.setBranchInterests).mockRejectedValue(new ApiError(400, 'UNKNOWN_BRANCH', 'x'))
    const w = await mountOpen()
    await w.get('[data-test="group-MUSIC"] input').setValue(true)
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(notify).toHaveBeenLastCalledWith({ kind: 'error', text: t.errors.byCode.UNKNOWN_BRANCH })
    expect(w.get('[data-test="count"]').text()).toBe('2 / 20 seçildi')
  })

  it('blocks the 21st choice in the browser with a message and sends nothing', async () => {
    stubReference(MANY)
    vi.mocked(accountApi.branchInterests).mockResolvedValue(MANY.slice(0, 20).map(interest))
    const w = await mountOpen()
    expect(w.get('[data-test="count"]').text()).toBe('20 / 20 seçildi')
    await w.get('[data-test="more"]').trigger('click')
    const last = w.findAll('input[type="checkbox"]').find((b) => !(b.element as HTMLInputElement).checked)!
    await last.setValue(true)
    expect(w.get('[data-test="count"]').text()).toBe('20 / 20 seçildi')
    expect(w.get('[data-test="limit"]').text()).toBe(t.account.interests.limit(20))
    expect((last.element as HTMLInputElement).checked).toBe(false)
    expect(accountApi.setBranchInterests).not.toHaveBeenCalled()
  })

  it('shows the first 10 chips of a group, keeps ticked ones visible, opens the rest with "+ Daha fazla" and shows every match when searching', async () => {
    stubReference(MANY)
    vi.mocked(accountApi.branchInterests).mockResolvedValue([interest(MANY[8]!)])
    const w = await mountOpen()
    // 10 first chips plus the ticked one that sorts last ("Branş 9")
    expect(w.findAll('[data-test="group-SPORTS"] input[type="checkbox"]')).toHaveLength(11)
    expect(w.get('[data-test="more"]').text()).toBe(t.account.interests.more)
    await w.get('input[type="search"]').setValue('Branş')
    expect(w.findAll('[data-test="group-SPORTS"] input[type="checkbox"]')).toHaveLength(21)
    expect(w.find('[data-test="more"]').exists()).toBe(false)
    await w.get('input[type="search"]').setValue('')
    expect(w.findAll('[data-test="group-SPORTS"] input[type="checkbox"]')).toHaveLength(11)
    await w.get('[data-test="more"]').trigger('click')
    expect(w.findAll('[data-test="group-SPORTS"] input[type="checkbox"]')).toHaveLength(21)
    expect(w.find('[data-test="more"]').exists()).toBe(false)
  })

  it('narrows the list with a search that lower-cases the Turkish way', async () => {
    const w = await mountOpen()
    await w.get('input[type="search"]').setValue('İLL')
    expect(w.findAll('legend').map((l) => l.text())).toEqual([t.courses.types.ART])
    await w.get('input[type="search"]').setValue('zzz')
    expect(w.find('[data-test="no-match"]').exists()).toBe(true)
    expect(w.findAll('fieldset')).toHaveLength(0)
  })

  it('shows a load error with Tekrar dene, and retries', async () => {
    vi.mocked(accountApi.branchInterests).mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'x'))
    const w = mountView()
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    await w.get('button').trigger('click')
    await flushPromises()
    expect(w.find('[data-test="add"]').exists()).toBe(true)
  })

  it('gives a provider manager a calm note and makes no call', async () => {
    const w = mountView('PROVIDER_MANAGER')
    await flushPromises()
    expect(w.get('[data-test="manager-note"]').text()).toBe(t.account.interests.managerOnly)
    expect(w.find('form').exists()).toBe(false)
    expect(accountApi.branchInterests).not.toHaveBeenCalled()
    expect(referenceApi.branches).not.toHaveBeenCalled()
  })
})
