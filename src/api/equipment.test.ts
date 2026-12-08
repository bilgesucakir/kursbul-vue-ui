import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from './client'
import { downloadFile } from './download'
import { equipmentApi, equipmentExportPath, equipmentListQuery, equipmentTemplatePath } from './equipment'

// Never a real server: only the wrapper's own functions are replaced.
vi.mock('./client', async (original) => ({ ...(await original<typeof import('./client')>()), api: vi.fn() }))
vi.mock('./download', () => ({ downloadFile: vi.fn() }))

const mockApi = vi.mocked(api)
const P = 'prov-1'
const BASE = `/api/v1/providers/${P}/equipment`

beforeEach(() => {
  mockApi.mockReset()
  mockApi.mockResolvedValue(undefined as never)
  vi.mocked(downloadFile).mockReset()
})

describe('equipment endpoints (doc 34)', () => {
  it('lists with the search and the page, an empty search is left out, never a /me address', async () => {
    expect(equipmentListQuery({})).toBe('page=0&size=20')
    expect(equipmentListQuery({ q: 'for ma', page: 2, size: 50 })).toBe('q=for+ma&page=2&size=50')
    await equipmentApi.list(P)
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}?page=0&size=20`)
    await equipmentApi.get(P, 'i/1')
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/i%2F1`)
    for (const [path] of mockApi.mock.calls) expect(path).not.toContain('/me')
  })

  it('creates with a POST, edits with a PUT that carries the version, deletes with a DELETE', async () => {
    await equipmentApi.create(P, { name: 'Forma', quantity: 30 })
    expect(mockApi).toHaveBeenLastCalledWith(BASE, { method: 'POST', body: { name: 'Forma', quantity: 30 } })
    await equipmentApi.update(P, 'i1', { version: 2, name: 'Forma', note: null })
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/i1`, { method: 'PUT', body: { version: 2, name: 'Forma', note: null } })
    await equipmentApi.remove(P, 'i1')
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/i1`, { method: 'DELETE' })
  })

  it('increases and adjusts with signed numbers as given', async () => {
    await equipmentApi.increase(P, 'i1', { quantity: 20, note: 'Sipariş' })
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/i1/increase`, { method: 'POST', body: { quantity: 20, note: 'Sipariş' } })
    await equipmentApi.adjust(P, 'i1', { delta: -2, reason: 'LOST' })
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/i1/adjustments`, { method: 'POST', body: { delta: -2, reason: 'LOST' } })
  })

  it('reads the history, the loans of an item (default ALL), the overdue loans and the equipment of a student', async () => {
    await equipmentApi.history(P, 'i1', { page: 1 })
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/i1/history?page=1&size=20`)
    await equipmentApi.loans(P, 'i1')
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/i1/loans?page=0&size=20&status=ALL`)
    await equipmentApi.loans(P, 'i1', { status: 'OPEN', size: 100 })
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/i1/loans?page=0&size=100&status=OPEN`)
    await equipmentApi.overdue(P, { size: 1 })
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/overdue?page=0&size=1`)
    await equipmentApi.studentEquipment(P, 's/1', { status: 'OPEN' })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/students/s%2F1/equipment?page=0&size=10&status=OPEN`)
  })

  it('gives to students and to a course, and takes back, all as POSTs with the body as given', async () => {
    const give = { returnable: true, students: [{ studentId: 's1', quantity: 2 }] }
    await equipmentApi.give(P, 'i1', give)
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/i1/loans`, { method: 'POST', body: give })
    const course = { courseId: 'c1', quantity: 1, returnable: false }
    await equipmentApi.giveCourse(P, 'i1', course)
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/i1/loans/course`, { method: 'POST', body: course })
    await equipmentApi.returnLoan(P, 'i1', 'l/1', { quantity: 1, condition: 'SAGLAM' })
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/i1/loans/l%2F1/return`, { method: 'POST', body: { quantity: 1, condition: 'SAGLAM' } })
  })

  it('sends the upload check as a multipart FormData with the field "file" and the language', async () => {
    const file = new File(['Malzeme tipi;Adet'], 'malzeme.csv', { type: 'text/csv' })
    await equipmentApi.importCheck(P, file, 'en')
    const [path, opts] = mockApi.mock.calls[0] as unknown as [string, { method: string; body: FormData }]
    expect(path).toBe(`${BASE}/import/check?lang=en`)
    expect(opts.method).toBe('POST')
    expect(opts.body).toBeInstanceOf(FormData)
    expect(opts.body.get('file')).toBe(file)
  })

  it('confirms the upload with the token and the rows', async () => {
    const body = { checkToken: 'abc', rows: [{ line: 2, name: 'Forma', quantity: 20, note: null, skip: false }] }
    await equipmentApi.importConfirm(P, body, 'tr')
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/import/confirm?lang=tr`, { method: 'POST', body })
  })

  it('builds the export address without dates and with the KVKK flag always true', () => {
    expect(equipmentExportPath(P)).toBe(`${BASE}/export?acknowledgeKvkk=true`)
    expect(equipmentExportPath(P)).not.toMatch(/from=|to=/)
  })

  it('builds the template address for the format and the language', () => {
    expect(equipmentTemplatePath(P, 'xlsx', 'tr')).toBe(`${BASE}/import/template?format=xlsx&lang=tr`)
    expect(equipmentTemplatePath(P, 'csv', 'en')).toBe(`${BASE}/import/template?format=csv&lang=en`)
  })

  it('downloads through downloadFile (token in the header, never in the address)', async () => {
    await equipmentApi.exportAll(P)
    expect(downloadFile).toHaveBeenLastCalledWith(`${BASE}/export?acknowledgeKvkk=true`, 'kursbul-malzeme.xlsx')
    await equipmentApi.downloadTemplate(P, 'csv', 'tr')
    expect(downloadFile).toHaveBeenLastCalledWith(`${BASE}/import/template?format=csv&lang=tr`, 'kursbul-malzeme-sablonu.csv')
    await equipmentApi.downloadTemplate(P, 'xlsx', 'en')
    expect(downloadFile).toHaveBeenLastCalledWith(`${BASE}/import/template?format=xlsx&lang=en`, 'kursbul-equipment-template.xlsx')
  })
})
