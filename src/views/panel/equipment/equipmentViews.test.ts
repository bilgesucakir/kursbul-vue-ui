import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { courseApi } from '@/api/courses'
import { equipmentApi } from '@/api/equipment'
import { providerApi } from '@/api/providers'
import { studentApi } from '@/api/students'
import StudentEquipment from '@/components/panel/student/StudentEquipment.vue'
import { setLang, t } from '@/i18n'
import { currentProvider } from '@/panel/currentProvider'
import { setEquipmentFlash, takeEquipmentFlash } from '@/panel/equipmentFlash'
import EquipmentAdjustView from './EquipmentAdjustView.vue'
import EquipmentGiveView from './EquipmentGiveView.vue'
import EquipmentIncreaseView from './EquipmentIncreaseView.vue'
import EquipmentItemView from './EquipmentItemView.vue'
import EquipmentNewView from './EquipmentNewView.vue'
import EquipmentOverdueView from './EquipmentOverdueView.vue'
import EquipmentReturnView from './EquipmentReturnView.vue'
import EquipmentView from './EquipmentView.vue'
import { picker } from '../pickerTest'

vi.mock('@/api/providers', () => ({ providerApi: { membership: vi.fn() } }))
vi.mock('@/api/courses', () => ({ courseApi: { list: vi.fn() } }))
vi.mock('@/api/students', () => ({ studentApi: { list: vi.fn(), get: vi.fn() } }))
vi.mock('@/api/equipment', () => ({
  equipmentApi: {
    list: vi.fn(), create: vi.fn(), get: vi.fn(), update: vi.fn(), remove: vi.fn(), increase: vi.fn(), adjust: vi.fn(), history: vi.fn(), give: vi.fn(),
    giveCourse: vi.fn(), returnLoan: vi.fn(), loans: vi.fn(), allLoans: vi.fn(), overdue: vi.fn(), studentEquipment: vi.fn(), exportAll: vi.fn(), downloadTemplate: vi.fn(),
    importCheck: vi.fn(), importConfirm: vi.fn(),
  },
}))

setLang('tr')

// jsdom has no modal dialog: a minimal stand-in so ConfirmDialog can open
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
}

const page = { template: '<div />' }
/** Tuesday 8 December 2026, noon in Turkey. */
const NOW = new Date('2026-12-08T09:00:00Z')

function setProvider(role: 'OWNER' | 'STAFF' = 'OWNER') {
  currentProvider.state.providers = [{ id: 'p1', name: 'Demo', myRole: role }]
  currentProvider.state.selectedId = 'p1'
}
function plan(included: boolean, enforce = true) {
  vi.mocked(providerApi.membership).mockResolvedValue({ enforce, entitlements: [{ key: 'EQUIPMENT', enabled: included, limit: null, used: null }] } as never)
}

const pageOf = <T,>(items: T[], over: Record<string, unknown> = {}) => ({ items, page: 0, size: 20, totalElements: items.length, totalPages: 1, ...over })
const item = (over: Record<string, unknown> = {}) => ({
  id: 'i1', name: 'Forma', note: null, totalQuantity: 30, outQuantity: 12, availableQuantity: 18, version: 3, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', ...over,
})
const loan = (over: Record<string, unknown> = {}) => ({
  id: 'l1', itemId: 'i1', itemName: 'Forma', studentId: 's1', firstName: 'Ece', lastName: 'Yılmaz', quantity: 3, returnable: true, status: 'OPEN',
  givenOn: '2026-12-01', expectedBackOn: '2026-12-05', returnedQuantity: 1, outstandingQuantity: 2, lostQuantity: 0, damagedQuantity: 0, returnedOn: null,
  returnCondition: null, overdue: true, note: null, recordedByName: 'Ece Hoca', returnedByName: null, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', ...over,
})
const err = (status: number, code: string, details: Record<string, unknown> | null = null) => new ApiError(status, code, 'server text', null, details)

const routes = (comp: object, pattern: string) => [
  { path: pattern, component: comp },
  { path: '/panel/equipment', component: page },
  { path: '/panel/equipment/new', component: page },
  { path: '/panel/equipment/import', component: page },
  { path: '/panel/equipment/overdue', component: page },
  { path: '/panel/equipment/:itemId', component: page },
  { path: '/panel/equipment/:itemId/:more(.*)', component: page },
  { path: '/panel/students/:id', component: page },
  { path: '/panel/membership', component: page },
]

type Mounted = Awaited<ReturnType<typeof mountAt>>
async function mountAt(path: string, pattern: string, comp: object) {
  const router = createRouter({ history: createMemoryHistory(), routes: routes(comp, pattern) })
  await router.push(path)
  await router.isReady()
  const w = mount(comp, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { w, router }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  document.body.innerHTML = ''
  takeEquipmentFlash()
  setProvider('OWNER')
  plan(true)
  vi.mocked(equipmentApi.overdue).mockResolvedValue(pageOf([], { totalElements: 0 }) as never)
  vi.mocked(equipmentApi.get).mockResolvedValue(item() as never)
  vi.mocked(equipmentApi.loans).mockResolvedValue(pageOf([loan()]) as never)
  vi.mocked(equipmentApi.history).mockResolvedValue(pageOf([]) as never)
  vi.mocked(courseApi.list).mockResolvedValue(pageOf([{ id: 'c1', name: 'Kız Voleybol Okulu' }]) as never)
})
afterEach(() => {
  vi.useRealTimers()
})

describe('/panel/equipment (the list)', () => {
  beforeEach(() => {
    vi.mocked(equipmentApi.list).mockResolvedValue(
      pageOf([item(), item({ id: 'i2', name: 'Top', totalQuantity: 5, outQuantity: 5, availableQuantity: 0 }), item({ id: 'i3', name: 'Düdük', totalQuantity: 4, outQuantity: 0, availableQuantity: 4 })]) as never,
    )
  })

  it('lists the item types with the three numbers and links each to its page', async () => {
    const { w } = await mountAt('/panel/equipment', '/panel/equipment', EquipmentView)
    expect(equipmentApi.list).toHaveBeenCalled()
    const row = w.find('[data-test=item-i1]')
    expect(row.text()).toContain('Forma')
    expect(row.text()).toContain('30')
    expect(row.text()).toContain('12')
    expect(row.text()).toContain('18')
    expect(row.find('a').attributes('href')).toBe('/panel/equipment/i1')
  })

  it('has Malzeme ekle as the one primary button and Excel’den yükle as a green Excel link', async () => {
    const { w } = await mountAt('/panel/equipment', '/panel/equipment', EquipmentView)
    expect(w.find('[data-test=add]').text()).toBe('Malzeme ekle')
    expect(w.find('[data-test=add]').classes()).not.toContain('secondary')
    expect(w.find('[data-test=upload]').attributes('href')).toBe('/panel/equipment/import')
    expect(w.find('[data-test=upload]').classes()).toContain('excel')
  })

  it('offers Ver only while some is in storage, and Geri al only while some is out', async () => {
    const { w } = await mountAt('/panel/equipment', '/panel/equipment', EquipmentView)
    const forma = w.find('[data-test=item-i1]')
    expect(forma.find('[data-test=give]').attributes('href')).toContain('/panel/equipment/i1/give')
    expect(forma.find('[data-test=take-back]').exists()).toBe(true)
    expect(forma.find('[data-test=increase]').attributes('href')).toContain('/panel/equipment/i1/increase')
    const top = w.find('[data-test=item-i2]')
    expect(top.find('[data-test=give]').exists()).toBe(false)
    expect(w.text()).not.toContain('Depoda yok') // the 0 under Depoda says it
    expect(w.find('[data-test=item-i3]').find('[data-test=take-back]').exists()).toBe(false)
  })

  it('keeps the search in the address', async () => {
    const { w, router } = await mountAt('/panel/equipment', '/panel/equipment', EquipmentView)
    await w.find('[data-test=q]').setValue('for')
    await w.find('form[role=search], form.search').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.query.q).toBe('for')
  })

  it('reads ?q= from the address', async () => {
    await mountAt('/panel/equipment?q=top', '/panel/equipment', EquipmentView)
    expect(vi.mocked(equipmentApi.list).mock.calls[0]![1]).toMatchObject({ q: 'top' })
  })

  it('links to Geciken iadeler with the count and leaves the line out when there are none', async () => {
    vi.mocked(equipmentApi.overdue).mockResolvedValue(pageOf([loan()], { totalElements: 3, size: 1 }) as never)
    const { w } = await mountAt('/panel/equipment', '/panel/equipment', EquipmentView)
    expect(w.find('[data-test=overdue-line]').text()).toContain('3')
    expect(w.find('a[data-test=overdue-line]').attributes('href')).toBe('/panel/equipment/overdue')
    vi.mocked(equipmentApi.overdue).mockResolvedValue(pageOf([], { totalElements: 0 }) as never)
    const second = await mountAt('/panel/equipment', '/panel/equipment', EquipmentView)
    expect(second.w.find('[data-test=overdue-line]').exists()).toBe(false)
  })

  it('sorts and searches through the address; the numbers are plain', async () => {
    const { w } = await mountAt('/panel/equipment?q=for', '/panel/equipment', EquipmentView)
    expect(equipmentApi.list).toHaveBeenLastCalledWith('p1', expect.objectContaining({ q: 'for', sort: 'NAME_ASC' }))
    await w.get('[data-test=sort]').setValue('TOTAL_DESC')
    await flushPromises()
    expect(equipmentApi.list).toHaveBeenLastCalledWith('p1', expect.objectContaining({ q: 'for', sort: 'TOTAL_DESC' }))
    expect(w.get('[data-test=out]').element.closest('a')).toBeNull()
  })

  it('switches between the two tables above the filters, one table at a time', async () => {
    vi.mocked(equipmentApi.allLoans).mockResolvedValue(pageOf([loan()]) as never)
    const { w, router } = await mountAt('/panel/equipment', '/panel/equipment', EquipmentView)
    expect(w.get('[data-test=tab-items]').attributes('aria-current')).toBe('page')
    expect(w.get('.list-tools').find('[data-test=tab-loans]').exists()).toBe(false)
    await w.get('[data-test=tab-loans]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ tab: 'loans' })
    expect(w.get('[data-test=tab-loans]').attributes('aria-current')).toBe('page')
    expect(w.find('[data-test=loans]').exists()).toBe(true)
    expect(w.find('[data-test=items]').exists()).toBe(false)
  })

  it('"Verilenler" says which student has what, how many and since when, with filters and a sort', async () => {
    vi.mocked(equipmentApi.allLoans).mockResolvedValue(pageOf([loan(), loan({ id: 'l2', status: 'GIVEN_AWAY', overdue: false, expectedBackOn: null, quantity: 1 })]) as never)
    const { w, router } = await mountAt('/panel/equipment?tab=loans&item=i1', '/panel/equipment', EquipmentView)
    expect(equipmentApi.allLoans).toHaveBeenCalledWith('p1', expect.objectContaining({ itemId: 'i1', status: 'OPEN', overdueOnly: false, sort: 'GIVEN_DESC', page: 0 }))
    const rows = w.findAll('[data-test=loan-row]')
    expect(rows[0]!.text()).toContain('Forma')
    expect(rows[0]!.text()).toContain('Ece Yılmaz')
    expect(rows[0]!.text()).toContain('2 (verilen 3)')
    expect(rows[0]!.text()).toContain('1 Aralık 2026')
    expect(rows[0]!.text()).toContain(t.status.overdue)
    expect(rows[0]!.get('[data-test=loan-return]').attributes('href')).toContain('/panel/equipment/i1/loans/l1/return')
    expect(rows[1]!.find('[data-test=loan-return]').exists()).toBe(false)
    await w.get('[data-test=loan-status]').setValue('LATE')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ tab: 'loans', item: 'i1', status: 'LATE' })
    expect(equipmentApi.allLoans).toHaveBeenLastCalledWith('p1', expect.objectContaining({ status: 'OPEN', overdueOnly: true }))
    await w.get('[data-test=loan-sort]').setValue('STUDENT_ASC')
    await flushPromises()
    expect(equipmentApi.allLoans).toHaveBeenLastCalledWith('p1', expect.objectContaining({ sort: 'STUDENT_ASC' }))
    await w.get('[data-test=clear-filters]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ tab: 'loans', sort: 'STUDENT_ASC' })
  })

  it('says why it is empty; the add button is there once, above', async () => {
    vi.mocked(equipmentApi.list).mockResolvedValue(pageOf([]) as never)
    const { w } = await mountAt('/panel/equipment', '/panel/equipment', EquipmentView)
    expect(w.text()).toContain(t.equipment.list.emptyTitle)
    expect(w.get('[data-test=export] button[type=submit]').attributes('disabled')).toBeDefined() // nothing to download
    expect(w.findAll('a[href="/panel/equipment/new"]')).toHaveLength(1)
    expect(w.findAll('a[href="/panel/equipment/import"]')).toHaveLength(1)
  })

  it('without the plan: a notice, no write buttons, the list and the Excel file stay', async () => {
    plan(false)
    const { w } = await mountAt('/panel/equipment', '/panel/equipment', EquipmentView)
    expect(w.find('[data-test=plan-notice]').exists()).toBe(true)
    for (const s of ['[data-test=add]', '[data-test=upload]', '[data-test=give]', '[data-test=take-back]', '[data-test=increase]']) expect(w.find(s).exists(), s).toBe(false)
    expect(w.find('[data-test=item-i1]').exists()).toBe(true)
    expect(w.find('[data-test=export]').exists()).toBe(true)
  })

  it('downloads the Excel file without dates and only after the KVKK tick', async () => {
    vi.mocked(equipmentApi.exportAll).mockResolvedValue('kursbul-malzeme.xlsx' as never)
    const { w } = await mountAt('/panel/equipment', '/panel/equipment', EquipmentView)
    expect(w.find('[data-test=export] input[type=date]').exists()).toBe(false)
    await w.find('[data-test=export] form').trigger('submit')
    await flushPromises()
    expect(equipmentApi.exportAll).not.toHaveBeenCalled()
    await w.find('[data-test=export] input[type=checkbox]').setValue(true)
    await w.find('[data-test=export] form').trigger('submit')
    await flushPromises()
    expect(equipmentApi.exportAll).toHaveBeenCalled()
  })

  it('shows the flash message of the last save', async () => {
    setEquipmentFlash({ kind: 'deleted', name: 'Forma' })
    const { w } = await mountAt('/panel/equipment', '/panel/equipment', EquipmentView)
    expect(w.text()).toContain('Forma')
  })
})

describe('/panel/equipment/new (Malzeme ekle)', () => {
  async function fill(w: Mounted['w'], name: string, quantity: string, note = '') {
    await w.find('[data-test=name]').setValue(name)
    await w.find('[data-test=quantity]').setValue(quantity)
    if (note) await w.find('[data-test=note]').setValue(note)
  }

  it('checks the name and the whole number in the browser', async () => {
    const { w } = await mountAt('/panel/equipment/new', '/panel/equipment/new', EquipmentNewView)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.equipment.v.nameRequired)
    await fill(w, 'Forma', '2.5')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(equipmentApi.create).not.toHaveBeenCalled()
  })

  it('creates the item and goes to the list with a message', async () => {
    vi.mocked(equipmentApi.create).mockResolvedValue(item() as never)
    const { w, router } = await mountAt('/panel/equipment/new', '/panel/equipment/new', EquipmentNewView)
    await fill(w, '  Forma ', '30', 'Yeni')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(equipmentApi.create).toHaveBeenCalledWith('p1', { name: 'Forma', quantity: 30, note: 'Yeni' })
    expect(router.currentRoute.value.path).toBe('/panel/equipment')
    expect(takeEquipmentFlash()).toMatchObject({ kind: 'created' })
  })

  it('on 409 EQUIPMENT_ALREADY_EXISTS offers Adet artır carrying the typed quantity', async () => {
    vi.mocked(equipmentApi.create).mockRejectedValue(err(409, 'EQUIPMENT_ALREADY_EXISTS', { existing: { id: 'i9', name: 'Forma', totalQuantity: 30 } }))
    const { w } = await mountAt('/panel/equipment/new', '/panel/equipment/new', EquipmentNewView)
    await fill(w, 'FORMA', '20', 'Yeni sipariş')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[data-test=exists]').text()).toContain('Bu malzeme zaten var (Forma, 30 adet). Adedini artırmak ister misiniz?')
    const href = decodeURIComponent(w.find('[data-test=exists-increase]').attributes('href')!)
    expect(href).toContain('/panel/equipment/i9/increase')
    expect(href).toContain('quantity=20')
  })

  it('links to the upload and, without the plan, shows only the notice', async () => {
    plan(false)
    const { w } = await mountAt('/panel/equipment/new', '/panel/equipment/new', EquipmentNewView)
    expect(w.find('[data-test=plan-notice]').exists()).toBe(true)
    expect(w.find('form').exists()).toBe(false)
  })
})

describe('/panel/equipment/:itemId/increase (Adet artır)', () => {
  const PATTERN = '/panel/equipment/:itemId/increase'

  it('asks the question and shows the new total while typing', async () => {
    const { w } = await mountAt('/panel/equipment/i1/increase', PATTERN, EquipmentIncreaseView)
    expect(w.find('[data-test=question]').text()).toBe('Forma: 30 adet. Kaç adet eklensin?')
    await w.find('[data-test=quantity]').setValue('20')
    expect(w.find('[data-test=new-total]').text()).toBe('Yeni toplam: 50')
  })

  it('starts with the quantity and the note from the address', async () => {
    const { w } = await mountAt('/panel/equipment/i1/increase?quantity=20&note=Yeni%20sipari%C5%9F', PATTERN, EquipmentIncreaseView)
    expect(w.find<HTMLInputElement>('[data-test=quantity]').element.value).toBe('20')
    expect(w.find<HTMLTextAreaElement>('[data-test=note]').element.value).toBe('Yeni sipariş')
  })

  it('saves and goes back to where it came from', async () => {
    vi.mocked(equipmentApi.increase).mockResolvedValue({ oldTotal: 30, newTotal: 50, item: item({ totalQuantity: 50 }) } as never)
    const { w, router } = await mountAt('/panel/equipment/i1/increase?from=%2Fpanel%2Fequipment%3Fq%3Dfo', PATTERN, EquipmentIncreaseView)
    await w.find('[data-test=quantity]').setValue('0')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(equipmentApi.increase).not.toHaveBeenCalled()
    await w.find('[data-test=quantity]').setValue('20')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(equipmentApi.increase).toHaveBeenCalledWith('p1', 'i1', { quantity: 20 })
    expect(router.currentRoute.value.fullPath).toBe('/panel/equipment?q=fo')
    expect(takeEquipmentFlash()).toMatchObject({ kind: 'increased', from: 30, to: 50 })
  })

  it('ignores a from address that is not inside the panel', async () => {
    vi.mocked(equipmentApi.increase).mockResolvedValue({ oldTotal: 30, newTotal: 31, item: item() } as never)
    const { w, router } = await mountAt('/panel/equipment/i1/increase?from=https%3A%2F%2Fevil.example', PATTERN, EquipmentIncreaseView)
    await w.find('[data-test=quantity]').setValue('1')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/panel/equipment/i1')
  })
})

describe('/panel/equipment/:itemId/adjust (Sayımı düzelt)', () => {
  const PATTERN = '/panel/equipment/:itemId/adjust'
  const choose = async (w: Mounted['w'], index: number) => {
    await w.findAll('input[type=radio]')[index]!.setValue(true)
  }

  it('shows the current numbers and asks for a reason first', async () => {
    const { w } = await mountAt('/panel/equipment/i1/adjust', PATTERN, EquipmentAdjustView)
    expect(w.find('[data-test=current]').text()).toContain('30')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.equipment.adjust.reasonRequired)
    expect(equipmentApi.adjust).not.toHaveBeenCalled()
  })

  it('a loss lowers the total: sends a negative delta', async () => {
    vi.mocked(equipmentApi.adjust).mockResolvedValue({ oldTotal: 30, newTotal: 28, item: item({ totalQuantity: 28 }) } as never)
    const { w, router } = await mountAt('/panel/equipment/i1/adjust', PATTERN, EquipmentAdjustView)
    await choose(w, 0)
    await w.find('[data-test=amount]').setValue('2')
    expect(w.find('[data-test=new-total]').text()).toBe('Yeni toplam: 28')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(equipmentApi.adjust).toHaveBeenCalledWith('p1', 'i1', { delta: -2, reason: 'LOST' })
    expect(router.currentRoute.value.path).toBe('/panel/equipment/i1')
  })

  it('refuses in the browser a new total below the pieces with students', async () => {
    const { w } = await mountAt('/panel/equipment/i1/adjust', PATTERN, EquipmentAdjustView)
    await choose(w, 2)
    await w.find('[data-test=amount]').setValue('5')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(equipmentApi.adjust).not.toHaveBeenCalled()
  })

  it('a count correction takes the correct total and can go up', async () => {
    vi.mocked(equipmentApi.adjust).mockResolvedValue({ oldTotal: 30, newTotal: 35, item: item({ totalQuantity: 35 }) } as never)
    const { w } = await mountAt('/panel/equipment/i1/adjust', PATTERN, EquipmentAdjustView)
    await choose(w, 2)
    await w.find('[data-test=amount]').setValue('35')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(equipmentApi.adjust).toHaveBeenCalledWith('p1', 'i1', { delta: 5, reason: 'COUNT_CORRECTION' })
  })
})

describe('/panel/equipment/:itemId (one item)', () => {
  const PATTERN = '/panel/equipment/:itemId'

  it('shows the three numbers and Ver as the primary button', async () => {
    const { w } = await mountAt('/panel/equipment/i1', PATTERN, EquipmentItemView)
    expect(w.find('h1').text()).toBe('Forma')
    expect([w.find('[data-test=total]').text(), w.find('[data-test=out]').text(), w.find('[data-test=available]').text()].join(' ')).toContain('30')
    expect(w.find('[data-test=give]').classes()).not.toContain('secondary')
    expect(w.find('[data-test=adjust]').text()).toBe('Sayımı düzelt')
  })

  it('lists the open loans with the student, the day, Gecikti and Geri al', async () => {
    const { w } = await mountAt('/panel/equipment/i1', PATTERN, EquipmentItemView)
    const row = w.find('[data-test=loan-l1]')
    expect(row.text()).toContain('Ece Yılmaz')
    expect(row.text()).toContain('Gecikti')
    expect(row.find('[data-test=take-back]').attributes('href')).toContain('/panel/equipment/i1/loans/l1/return')
  })

  it('does not mark a loan that is not late', async () => {
    vi.mocked(equipmentApi.loans).mockResolvedValue(pageOf([loan({ overdue: false })]) as never)
    const { w } = await mountAt('/panel/equipment/i1', PATTERN, EquipmentItemView)
    expect(w.find('[data-test=loan-l1]').text()).not.toContain('Gecikti')
  })

  it('writes the history in words with no middle dots', async () => {
    vi.mocked(equipmentApi.history).mockResolvedValue(
      pageOf([
        { type: 'LOAN', id: 'l1', at: '2026-12-07T10:00:00Z', byName: 'Ece Hoca', note: null, firstName: 'Ece', lastName: 'Yılmaz', studentId: 's1', quantity: 2, returnable: true, givenOn: '2026-12-07', returnedQuantity: 0 },
        { type: 'ADJUSTMENT', id: 'a1', at: '2026-12-06T10:00:00Z', byName: 'Ece Hoca', note: null, reason: 'PURCHASED', delta: 20, totalAfter: 50, adjustedOn: '2026-12-06' },
      ]) as never,
    )
    const { w } = await mountAt('/panel/equipment/i1', PATTERN, EquipmentItemView)
    const rows = w.findAll('[data-test=history-row]')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.text()).toContain('Ece Yılmaz için 2 adet verildi (geri alınacak)')
    expect(w.find('[data-test=history]').text()).not.toContain('·')
  })

  it('saves the name and note with the version', async () => {
    vi.mocked(equipmentApi.update).mockResolvedValue(item({ name: 'Forma 2', version: 4 }) as never)
    const { w } = await mountAt('/panel/equipment/i1', PATTERN, EquipmentItemView)
    await w.find('[data-test=name]').setValue('Forma 2')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(vi.mocked(equipmentApi.update).mock.calls[0]![2]).toMatchObject({ version: 3, name: 'Forma 2' })
  })

  it('a stale version loads the latest and says so', async () => {
    vi.mocked(equipmentApi.update).mockRejectedValueOnce(err(409, 'STALE_VERSION'))
    const { w } = await mountAt('/panel/equipment/i1', PATTERN, EquipmentItemView)
    vi.mocked(equipmentApi.get).mockResolvedValue(item({ name: 'Forma (yeni)', version: 5 }) as never)
    await w.find('[data-test=name]').setValue('Forma 2')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.equipment.item.stale)
    expect(w.find<HTMLInputElement>('[data-test=name]').element.value).toBe('Forma (yeni)')
  })

  it('Sil on an item without loans asks once and goes to the list', async () => {
    vi.mocked(equipmentApi.get).mockResolvedValue(item({ outQuantity: 0, availableQuantity: 30 }) as never)
    vi.mocked(equipmentApi.remove).mockResolvedValue(undefined as never)
    const { w, router } = await mountAt('/panel/equipment/i1', PATTERN, EquipmentItemView)
    await w.find('[data-test=delete]').trigger('click')
    expect(w.find('dialog').text()).toContain('Forma silinsin mi?')
    await w.find('dialog .btn.danger').trigger('click')
    await flushPromises()
    expect(equipmentApi.remove).toHaveBeenCalledWith('p1', 'i1')
    expect(router.currentRoute.value.path).toBe('/panel/equipment')
    expect(takeEquipmentFlash()).toMatchObject({ kind: 'deleted', name: 'Forma' })
  })

  it('409 EQUIPMENT_HAS_LOANS explains and removes the Sil button', async () => {
    vi.mocked(equipmentApi.get).mockResolvedValue(item({ outQuantity: 0, availableQuantity: 30 }) as never)
    vi.mocked(equipmentApi.remove).mockRejectedValue(err(409, 'EQUIPMENT_HAS_LOANS'))
    const { w } = await mountAt('/panel/equipment/i1', PATTERN, EquipmentItemView)
    await w.find('[data-test=delete]').trigger('click')
    await w.find('dialog .btn.danger').trigger('click')
    await flushPromises()
    expect(w.find('[data-test=has-loans]').exists()).toBe(true)
    expect(w.find('[data-test=delete]').exists()).toBe(false)
  })

  it('offers no Sil while students have some', async () => {
    const { w } = await mountAt('/panel/equipment/i1', PATTERN, EquipmentItemView)
    expect(w.find('[data-test=delete]').exists()).toBe(false)
  })

  it('is readable without the plan but has no write controls', async () => {
    plan(false)
    const { w } = await mountAt('/panel/equipment/i1', PATTERN, EquipmentItemView)
    expect(w.find('[data-test=plan-notice]').exists()).toBe(true)
    for (const s of ['[data-test=give]', '[data-test=increase]', '[data-test=adjust]', '[data-test=take-back]', '[data-test=delete]', '[data-test=save]']) expect(w.find(s).exists(), s).toBe(false)
    expect(w.find('[data-test=loan-l1]').exists()).toBe(true)
  })

  it('says it when the item is not found', async () => {
    vi.mocked(equipmentApi.get).mockRejectedValue(err(404, 'EQUIPMENT_NOT_FOUND'))
    const { w } = await mountAt('/panel/equipment/zzz', PATTERN, EquipmentItemView)
    expect(w.text()).toContain(t.equipment.notFoundTitle)
  })
})

describe('/panel/equipment/:itemId/give (Ver)', () => {
  const PATTERN = '/panel/equipment/:itemId/give'
  const students = [
    { id: 's1', firstName: 'Ece', lastName: 'Yılmaz', openCourses: [] },
    { id: 's2', firstName: 'Can', lastName: 'Kaya', openCourses: [] },
  ]
  async function addStudents(w: Mounted['w'], ...ids: number[]) {
    vi.mocked(studentApi.list).mockResolvedValue(pageOf(students) as never)
    await w.find('[data-test=student-q]').setValue('e')
    await w.find('form.search').trigger('submit')
    await flushPromises()
    for (let k = 0; k < ids.length; k++) await w.find('[data-test=add-student]').trigger('click')
  }

  it('shows Depoda and asks for loan or gift with no default', async () => {
    const { w } = await mountAt('/panel/equipment/i1/give', PATTERN, EquipmentGiveView)
    expect(w.find('[data-test=available]').text()).toContain('18')
    expect(w.find('[data-test=kind]').findAll('input').map((r) => (r.element as HTMLInputElement).checked)).toEqual([false, false])
    await addStudents(w, 0)
    await w.find('form.form').trigger('submit')
    await flushPromises()
    expect(equipmentApi.give).not.toHaveBeenCalled()
    expect(w.text()).toContain(t.equipment.give.kindRequired)
  })

  it('adds students once with quantity 1 and takes a row out', async () => {
    const { w } = await mountAt('/panel/equipment/i1/give', PATTERN, EquipmentGiveView)
    await addStudents(w, 0, 1)
    expect(w.findAll('[data-test=row-quantity]').map((i) => (i.element as HTMLInputElement).value)).toEqual(['1', '1'])
    await w.find('[data-test=row-s1] [data-test=remove-student]').trigger('click')
    expect(w.find('[data-test=row-s1]').exists()).toBe(false)
  })

  it('refuses in the browser a sum larger than Depoda', async () => {
    const { w } = await mountAt('/panel/equipment/i1/give', PATTERN, EquipmentGiveView)
    await w.find('[data-test=kind] input').setValue(true)
    await addStudents(w, 0, 1)
    const qty = w.findAll('[data-test=row-quantity]')
    await qty[0]!.setValue('10')
    await qty[1]!.setValue('9')
    await w.find('form.form').trigger('submit')
    await flushPromises()
    expect(equipmentApi.give).not.toHaveBeenCalled()
    expect(w.find('[data-test=sum-error]').text()).toBe(t.equipment.give.tooMuch(19, 18))
  })

  it('gives a loan to the chosen students and goes to the item', async () => {
    vi.mocked(equipmentApi.give).mockResolvedValue({ loans: [loan({ quantity: 2 }), loan({ id: 'l2', quantity: 1 })], item: item() } as never)
    const { w, router } = await mountAt('/panel/equipment/i1/give', PATTERN, EquipmentGiveView)
    await w.find('[data-test=kind] input').setValue(true)
    await addStudents(w, 0, 1)
    await w.findAll('[data-test=row-quantity]')[0]!.setValue('2')
    picker(w, '[data-test=expected-on]').set('2026-12-20')
    await w.find('form.form').trigger('submit')
    await flushPromises()
    expect(equipmentApi.give).toHaveBeenCalledWith('p1', 'i1', {
      returnable: true, givenOn: '2026-12-08', expectedBackOn: '2026-12-20', students: [{ studentId: 's1', quantity: 2 }, { studentId: 's2', quantity: 1 }],
    })
    expect(router.currentRoute.value.path).toBe('/panel/equipment/i1')
    expect(takeEquipmentFlash()).toMatchObject({ kind: 'given', quantity: 3 })
  })

  it('a gift hides the expected day and does not send it', async () => {
    vi.mocked(equipmentApi.give).mockResolvedValue({ loans: [loan({ quantity: 1 })], item: item() } as never)
    const { w } = await mountAt('/panel/equipment/i1/give', PATTERN, EquipmentGiveView)
    await w.find('[data-test=kind]').findAll('input')[1]!.setValue(true)
    expect(w.find('[data-test=expected-on]').exists()).toBe(false)
    await addStudents(w, 0)
    await w.find('form.form').trigger('submit')
    await flushPromises()
    expect(vi.mocked(equipmentApi.give).mock.calls[0]![2]).toEqual({ returnable: false, givenOn: '2026-12-08', students: [{ studentId: 's1', quantity: 1 }] })
  })

  it('refuses a given-on day in the future', async () => {
    const { w } = await mountAt('/panel/equipment/i1/give', PATTERN, EquipmentGiveView)
    await w.find('[data-test=kind] input').setValue(true)
    await addStudents(w, 0)
    picker(w, '[data-test=given-on]').set('2026-12-09')
    await w.find('form.form').trigger('submit')
    await flushPromises()
    expect(equipmentApi.give).not.toHaveBeenCalled()
  })

  it('gives to a whole course', async () => {
    vi.mocked(equipmentApi.giveCourse).mockResolvedValue({ loans: [loan(), loan({ id: 'l2' })], item: item() } as never)
    const { w, router } = await mountAt('/panel/equipment/i1/give', PATTERN, EquipmentGiveView)
    await w.find('[data-test=kind] input').setValue(true)
    await w.find('[data-test=who]').findAll('input')[1]!.setValue(true)
    await flushPromises()
    expect(courseApi.list).toHaveBeenCalled()
    await w.find('form.form').trigger('submit')
    await flushPromises()
    expect(equipmentApi.giveCourse).not.toHaveBeenCalled()
    await w.find('[data-test=course]').setValue('c1')
    await w.find('[data-test=course-quantity]').setValue('2')
    await w.find('form.form').trigger('submit')
    await flushPromises()
    expect(equipmentApi.giveCourse).toHaveBeenCalledWith('p1', 'i1', { courseId: 'c1', quantity: 2, returnable: true, givenOn: '2026-12-08' })
    expect(router.currentRoute.value.path).toBe('/panel/equipment/i1')
  })

  it('409 EQUIPMENT_NOT_AVAILABLE says how many are in storage and reads the item again', async () => {
    vi.mocked(equipmentApi.give).mockRejectedValue(err(409, 'EQUIPMENT_NOT_AVAILABLE', { availableQuantity: 4, requestedQuantity: 5 }))
    const { w } = await mountAt('/panel/equipment/i1/give', PATTERN, EquipmentGiveView)
    await w.find('[data-test=kind] input').setValue(true)
    await addStudents(w, 0)
    vi.mocked(equipmentApi.get).mockResolvedValue(item({ availableQuantity: 4 }) as never)
    await w.find('form.form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain('Depoda 4 adet var')
    expect(w.find('[data-test=available]').text()).toContain('4')
  })

  it('opens with a student already in the list from ?studentId=', async () => {
    vi.mocked(studentApi.get).mockResolvedValue({ id: 's1', firstName: 'Ece', lastName: 'Yılmaz' } as never)
    const { w } = await mountAt('/panel/equipment/i1/give?studentId=s1', PATTERN, EquipmentGiveView)
    expect(studentApi.get).toHaveBeenCalledWith('p1', 's1')
    expect(w.find('[data-test=row-s1]').text()).toContain('Ece Yılmaz')
  })

  it('with none in storage there is no form', async () => {
    vi.mocked(equipmentApi.get).mockResolvedValue(item({ availableQuantity: 0 }) as never)
    const { w } = await mountAt('/panel/equipment/i1/give', PATTERN, EquipmentGiveView)
    expect(w.find('[data-test=none-available]').exists()).toBe(true)
    expect(w.find('form.form').exists()).toBe(false)
  })

  it('without the plan shows only the notice', async () => {
    plan(false)
    const { w } = await mountAt('/panel/equipment/i1/give', PATTERN, EquipmentGiveView)
    expect(w.find('[data-test=plan-notice]').exists()).toBe(true)
    expect(w.find('form.form').exists()).toBe(false)
  })
})

describe('/panel/equipment/:itemId/loans/:loanId/return (Geri al)', () => {
  const PATTERN = '/panel/equipment/:itemId/loans/:loanId/return'
  const PATH = '/panel/equipment/i1/loans/l1/return'

  it('shows the student, the item and what is outstanding, and starts with everything outstanding', async () => {
    const { w } = await mountAt(PATH, PATTERN, EquipmentReturnView)
    const facts = w.find('[data-test=facts]').text()
    expect(facts).toContain('Ece Yılmaz')
    expect(facts).toContain('Forma')
    expect(w.find('[data-test=outstanding]').text()).toContain('2')
    expect(w.find<HTMLInputElement>('[data-test=quantity]').element.value).toBe('2')
    expect(w.find('[data-test=condition]').findAll('input').map((r) => (r.element as HTMLInputElement).checked)).toEqual([false, false, false])
  })

  it('needs the condition and a quantity from 1 to the outstanding', async () => {
    const { w } = await mountAt(PATH, PATTERN, EquipmentReturnView)
    await w.find('[data-test=quantity]').setValue('3')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(equipmentApi.returnLoan).not.toHaveBeenCalled()
    expect(w.text()).toContain(t.equipment.ret.conditionRequired)
  })

  it('takes back part of it and goes back to the page in from', async () => {
    vi.mocked(equipmentApi.returnLoan).mockResolvedValue({ loan: loan(), item: item() } as never)
    const { w, router } = await mountAt(`${PATH}?from=%2Fpanel%2Fstudents%2Fs1`, PATTERN, EquipmentReturnView)
    await w.find('[data-test=quantity]').setValue('1')
    await w.find('[data-test=condition]').findAll('input')[1]!.setValue(true)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(equipmentApi.returnLoan).toHaveBeenCalledWith('p1', 'i1', 'l1', { quantity: 1, condition: 'HASARLI', returnedOn: '2026-12-08' })
    expect(router.currentRoute.value.path).toBe('/panel/students/s1')
    expect(takeEquipmentFlash()).toMatchObject({ kind: 'returned', quantity: 1 })
  })

  it('does not follow a from address outside the panel', async () => {
    vi.mocked(equipmentApi.returnLoan).mockResolvedValue({ loan: loan(), item: item() } as never)
    const { w, router } = await mountAt(`${PATH}?from=%2F%2Fevil.example`, PATTERN, EquipmentReturnView)
    await w.find('[data-test=condition]').findAll('input')[0]!.setValue(true)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/panel/equipment/i1')
  })

  it('says the code in words and reads the loan again', async () => {
    vi.mocked(equipmentApi.returnLoan).mockRejectedValue(err(409, 'EQUIPMENT_RETURN_TOO_MANY'))
    const { w } = await mountAt(PATH, PATTERN, EquipmentReturnView)
    await w.find('[data-test=condition]').findAll('input')[0]!.setValue(true)
    vi.mocked(equipmentApi.loans).mockClear()
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.errors.byCode.EQUIPMENT_RETURN_TOO_MANY)
    expect(equipmentApi.loans).toHaveBeenCalled()
  })

  it('a closed loan has no form, a gift cannot be taken back, an unknown loan says so', async () => {
    vi.mocked(equipmentApi.loans).mockResolvedValue(pageOf([loan({ status: 'RETURNED', outstandingQuantity: 0, overdue: false })]) as never)
    const closed = await mountAt(PATH, PATTERN, EquipmentReturnView)
    expect(closed.w.find('[data-test=closed]').exists()).toBe(true)
    expect(closed.w.find('form').exists()).toBe(false)
    vi.mocked(equipmentApi.loans).mockResolvedValue(pageOf([loan({ returnable: false, status: 'GIVEN_AWAY', outstandingQuantity: 0 })]) as never)
    const gift = await mountAt(PATH, PATTERN, EquipmentReturnView)
    expect(gift.w.find('[data-test=give-away]').exists()).toBe(true)
    vi.mocked(equipmentApi.loans).mockResolvedValue(pageOf([loan({ id: 'other' })]) as never)
    const none = await mountAt(PATH, PATTERN, EquipmentReturnView)
    expect(none.w.text()).toContain(t.equipment.ret.loanNotFound)
  })
})

describe('/panel/equipment/overdue (Geciken iadeler)', () => {
  it('lists the student, the item and Geri al', async () => {
    vi.mocked(equipmentApi.overdue).mockResolvedValue(pageOf([loan()]) as never)
    const { w } = await mountAt('/panel/equipment/overdue', '/panel/equipment/overdue', EquipmentOverdueView)
    const row = w.find('[data-test=loan-l1]')
    expect(row.find('a').attributes('href')).toBe('/panel/students/s1')
    expect(row.text()).toContain('Forma')
    expect(row.find('[data-test=take-back]').attributes('href')).toContain('/panel/equipment/i1/loans/l1/return')
  })

  it('says "Geciken iade yok." when there is none', async () => {
    const { w } = await mountAt('/panel/equipment/overdue', '/panel/equipment/overdue', EquipmentOverdueView)
    expect(w.find('[data-test=empty]').text()).toBe('Geciken iade yok.')
  })
})

describe('the Malzeme section of the student page', () => {
  const mountStudent = async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: routes(page, '/x') })
    await router.push('/x')
    const w = mount(StudentEquipment, { props: { providerId: 'p1', studentId: 's1' }, global: { plugins: [router] }, attachTo: document.body })
    await flushPromises()
    return w
  }

  it('says what the student has now, lists open loans with Geri al and the past ones below', async () => {
    vi.mocked(equipmentApi.studentEquipment).mockImplementation((async (_p: string, _s: string, params: { status?: string }) =>
      params.status === 'OPEN'
        ? { heldNowQuantity: 2, loans: pageOf([loan()]) }
        : { heldNowQuantity: 2, loans: pageOf([loan({ id: 'l8', status: 'RETURNED', outstandingQuantity: 0, overdue: false, returnedOn: '2026-11-20' })]) }) as never)
    const w = await mountStudent()
    expect(w.find('[data-test=held]').text()).toBe('Şu an elinde: 2 adet')
    const open = w.find('[data-test=open-l1]')
    expect(open.text()).toContain('Forma')
    const href = decodeURIComponent(open.find('[data-test=take-back]').attributes('href')!)
    expect(href).toContain('from=/panel/students/s1')
    expect(w.find('[data-test=past-l8]').text()).toContain('Geri alındı')
    expect(w.find('[data-test=to-list]').attributes('href')).toBe('/panel/equipment')
  })

  it('says so when nothing was ever given', async () => {
    vi.mocked(equipmentApi.studentEquipment).mockResolvedValue({ heldNowQuantity: 0, loans: pageOf([]) } as never)
    const w = await mountStudent()
    expect(w.find('[data-test=none]').text()).toBe(t.equipment.student.none)
  })

  it('has no Geri al without the plan', async () => {
    plan(false)
    vi.mocked(equipmentApi.studentEquipment).mockResolvedValue({ heldNowQuantity: 2, loans: pageOf([loan()]) } as never)
    const w = await mountStudent()
    expect(w.find('[data-test=open-l1]').exists()).toBe(true)
    expect(w.find('[data-test=take-back]').exists()).toBe(false)
  })
})
