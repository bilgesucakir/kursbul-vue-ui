import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { equipmentApi } from '@/api/equipment'
import { providerApi } from '@/api/providers'
import type { EquipmentImportCheck, EquipmentImportRow } from '@/api/types'
import { setLang, t } from '@/i18n'
import { currentProvider } from '@/panel/currentProvider'
import EquipmentImportView from './EquipmentImportView.vue'

vi.mock('@/api/providers', () => ({ providerApi: { membership: vi.fn() } }))
vi.mock('@/api/equipment', () => ({ equipmentApi: { importCheck: vi.fn(), importConfirm: vi.fn(), downloadTemplate: vi.fn() } }))

setLang('tr')

const row = (over: Partial<EquipmentImportRow>): EquipmentImportRow => ({
  line: 2, name: 'Forma', quantity: 20, note: null, status: 'NEW', itemId: null, currentTotal: null, newTotal: 20, mergedLines: null,
  errorCode: null, message: null, skipped: false, ...over,
})
const exists = (line: number, name: string, current: number, quantity: number) =>
  row({ line, name, quantity, status: 'EXISTS', itemId: `id-${line}`, currentTotal: current, newTotal: current + quantity })
const check = (rows: EquipmentImportRow[], token = 'tok'): EquipmentImportCheck => ({ checkToken: token, rowCount: rows.length, rows, summary: {} as EquipmentImportCheck['summary'] })
const good = () => check([row({ line: 2, name: 'Top', quantity: 5, newTotal: 5 }), exists(3, 'Forma', 30, 20), exists(4, 'Krampon', 4, 2)])

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/panel/equipment/import', component: EquipmentImportView }, { path: '/panel/equipment', component: { template: '<div />' } }, { path: '/panel/equipment/new', component: { template: '<div />' } }],
  })
  await router.push('/panel/equipment/import')
  await router.isReady()
  const w = mount(EquipmentImportView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return w
}
type W = Awaited<ReturnType<typeof mountView>>

async function choose(w: W, name: string, size: number) {
  const input = w.find<HTMLInputElement>('[data-test=file]')
  const file = new File([new Uint8Array(size)], name)
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
}
async function toPreview(w: W) {
  await choose(w, 'malzeme.xlsx', 100)
  await w.find('form').trigger('submit')
  await flushPromises()
}

beforeEach(() => {
  vi.clearAllMocks()
  document.body.innerHTML = ''
  currentProvider.state.providers = [{ id: 'p1', name: 'Demo', myRole: 'OWNER' }]
  currentProvider.state.selectedId = 'p1'
  vi.mocked(providerApi.membership).mockResolvedValue({ enforce: true, entitlements: [{ key: 'EQUIPMENT', enabled: true, limit: null, used: null }] } as never)
})

describe('/panel/equipment/import (Excel’den yükle)', () => {
  it('shows the columns, the rules and the template buttons first', async () => {
    const w = await mountView()
    expect(w.find('[data-test=columns]').text()).toContain(t.equipment.import.colName.column)
    expect(w.findAll('[data-test=rules] li').length).toBeGreaterThan(0)
    expect(w.find('[data-test=template-xlsx]').exists()).toBe(true)
    expect(w.find('[data-test=template-csv]').exists()).toBe(true)
  })

  it('refuses a wrong extension and a file over 1 MB without calling the API', async () => {
    const w = await mountView()
    await choose(w, 'malzeme.txt', 100)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.equipment.import.fileBadType)
    await choose(w, 'malzeme.xlsx', 2 * 1024 * 1024)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.equipment.import.fileTooBig)
    expect(equipmentApi.importCheck).not.toHaveBeenCalled()
  })

  it('asks for a file when none was chosen', async () => {
    const w = await mountView()
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.equipment.import.fileRequired)
    expect(equipmentApi.importCheck).not.toHaveBeenCalled()
  })

  it('checks the file and shows the preview with Evet and Hayır', async () => {
    vi.mocked(equipmentApi.importCheck).mockResolvedValue(good())
    const w = await mountView()
    await toPreview(w)
    expect(vi.mocked(equipmentApi.importCheck).mock.calls[0]![0]).toBe('p1')
    expect(vi.mocked(equipmentApi.importCheck).mock.calls[0]![1]).toBeInstanceOf(File)
    expect(w.find('[data-test=preview]').exists()).toBe(true)
    expect(w.find('[data-test=row-3]').text()).toContain('Forma')
    expect(w.find('[data-test=confirm]').text()).toBe(t.equipment.import.yes)
    expect(w.find('[data-test=cancel]').text()).toBe(t.equipment.import.no)
  })

  it('Atla on an existing row moves it to skipped and the confirm carries it with skip', async () => {
    vi.mocked(equipmentApi.importCheck).mockResolvedValue(good())
    vi.mocked(equipmentApi.importConfirm).mockResolvedValue({ createdCount: 1, increasedCount: 1, skippedCount: 1, unchangedCount: 0 } as never)
    const w = await mountView()
    await toPreview(w)
    const radios = w.find('[data-test=row-4]').findAll('input[type=radio]')
    await radios[1]!.setValue(true)
    expect(w.find('[data-test=section-skipped]').exists()).toBe(true)
    await w.find('[data-test=confirm]').trigger('click')
    await flushPromises()
    const body = vi.mocked(equipmentApi.importConfirm).mock.calls[0]![1]
    expect(body.checkToken).toBe('tok')
    expect(body.rows.find((r) => r.line === 4)?.skip).toBe(true)
    expect(body.rows.find((r) => r.line === 3)?.skip).toBe(false)
    expect(w.find('[data-test=done]').exists()).toBe(true)
    expect(w.find('[data-test=done-text]').text().length).toBeGreaterThan(0)
    expect(w.find('[data-test=to-list]').attributes('href')).toBe('/panel/equipment')
  })

  it('Hayır, vazgeç goes back to the upload and saves nothing', async () => {
    vi.mocked(equipmentApi.importCheck).mockResolvedValue(good())
    const w = await mountView()
    await toPreview(w)
    await w.find('[data-test=cancel]').trigger('click')
    await flushPromises()
    expect(equipmentApi.importConfirm).not.toHaveBeenCalled()
    expect(w.find('[data-test=file]').exists()).toBe(true)
    expect(w.text()).toContain(t.equipment.import.cancelled)
  })

  it('409 EQUIPMENT_STOCK_CHANGED replaces the preview with the fresh check and warns', async () => {
    vi.mocked(equipmentApi.importCheck).mockResolvedValue(good())
    const fresh = check([exists(3, 'Forma', 35, 20)], 'fresh')
    vi.mocked(equipmentApi.importConfirm).mockRejectedValue(new ApiError(409, 'EQUIPMENT_STOCK_CHANGED', 'x', null, { check: fresh }))
    const w = await mountView()
    await toPreview(w)
    await w.find('[data-test=confirm]').trigger('click')
    await flushPromises()
    expect(w.text()).toContain(t.equipment.import.stockChanged)
    expect(w.find('[data-test=row-2]').exists()).toBe(false)
    expect(w.find('[data-test=row-3]').text()).toContain('35')
    vi.mocked(equipmentApi.importConfirm).mockResolvedValue({ createdCount: 0, increasedCount: 1, skippedCount: 0, unchangedCount: 0 } as never)
    await w.find('[data-test=confirm]').trigger('click')
    await flushPromises()
    expect(vi.mocked(equipmentApi.importConfirm).mock.calls[1]![1].checkToken).toBe('fresh')
  })

  it('when every row has an error there is no Evet button, only another file', async () => {
    vi.mocked(equipmentApi.importCheck).mockResolvedValue(check([row({ line: 2, name: null, quantity: null, status: 'ERROR', errorCode: 'ROW_INVALID', message: 'Satır 2: Adet bir sayı değil.', newTotal: null })]))
    const w = await mountView()
    await toPreview(w)
    expect(w.find('[data-test=confirm]').exists()).toBe(false)
    expect(w.find('[data-test=nothing]').exists()).toBe(true)
    expect(w.find('[data-test=another]').exists()).toBe(true)
    expect(w.find('[data-test=row-error]').text()).toContain('Satır 2')
  })

  it('says the API error in words and the 429 as the hourly limit', async () => {
    vi.mocked(equipmentApi.importCheck).mockRejectedValueOnce(new ApiError(400, 'EQUIPMENT_HEADINGS_INVALID', 'x', null, null))
    const w = await mountView()
    await toPreview(w)
    expect(w.text()).toContain(t.errors.byCode.EQUIPMENT_HEADINGS_INVALID)
    vi.mocked(equipmentApi.importCheck).mockRejectedValueOnce(new ApiError(429, 'RATE_LIMITED', 'x', null, null))
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.equipment.import.rateLimited)
  })

  it('without the plan shows the notice and no file form', async () => {
    vi.mocked(providerApi.membership).mockResolvedValue({ enforce: true, entitlements: [{ key: 'EQUIPMENT', enabled: false, limit: null, used: null }] } as never)
    const w = await mountView()
    expect(w.find('[data-test=plan-notice]').exists()).toBe(true)
    expect(w.find('[data-test=file]').exists()).toBe(false)
  })
})
