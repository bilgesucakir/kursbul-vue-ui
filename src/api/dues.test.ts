import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from './client'
import { downloadFile } from './download'
import { duesApi, duesExportPath, duesStatusQuery, duesTotalsQuery } from './dues'

// Never a real server: only the wrapper's own functions are replaced.
vi.mock('./client', async (original) => ({ ...(await original<typeof import('./client')>()), api: vi.fn() }))
vi.mock('./download', () => ({ downloadFile: vi.fn() }))

const mockApi = vi.mocked(api)
const P = 'prov-1'
const C = 'course-1'
const BASE = `/api/v1/providers/${P}/courses/${C}/dues`

beforeEach(() => {
  mockApi.mockReset()
  mockApi.mockResolvedValue(undefined as never)
  vi.mocked(downloadFile).mockReset()
})

describe('dues endpoints (doc 33)', () => {
  it('reads a course with or without a period, never a /me address', async () => {
    await duesApi.course(P, C)
    expect(mockApi).toHaveBeenLastCalledWith(BASE)
    await duesApi.course(P, C, '2026-12-01')
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}?period=2026-12-01`)
    await duesApi.get(P, C, 'd/1')
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/d%2F1`)
    for (const [path] of mockApi.mock.calls) expect(path).not.toContain('/me')
  })

  it('records, bulk and multi-period are POSTs with the body as given', async () => {
    const one = { studentId: 's1', period: '2026-12-01', paidOn: '2026-12-08' }
    await duesApi.record(P, C, one)
    expect(mockApi).toHaveBeenLastCalledWith(BASE, { method: 'POST', body: one })
    const bulk = { studentIds: ['a', 'b'], period: '2026-12-01' }
    await duesApi.bulk(P, C, bulk)
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/bulk`, { method: 'POST', body: bulk })
    const multi = { studentId: 's1', periods: ['2026-10-01', '2026-11-01'] }
    await duesApi.multiPeriod(P, C, multi)
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/multi-period`, { method: 'POST', body: multi })
  })

  it('corrects with a PUT and cancels with a POST, both with the version', async () => {
    await duesApi.correct(P, C, 'd1', { version: 2, amount: 900, paidOn: '2026-12-01' })
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/d1`, { method: 'PUT', body: { version: 2, amount: 900, paidOn: '2026-12-01' } })
    await duesApi.cancel(P, C, 'd1', { version: 3, reason: 'yanlış öğrenci' })
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/d1/cancel`, { method: 'POST', body: { version: 3, reason: 'yanlış öğrenci' } })
  })

  it('has no delete: records are never deleted', () => {
    expect(Object.keys(duesApi)).not.toContain('remove')
    expect(Object.keys(duesApi)).not.toContain('delete')
  })

  it('reads the history of a student, 0-based and newest first (the API sorts)', async () => {
    await duesApi.history(P, 's/1', { page: 2 })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/students/s%2F1/dues?page=2&size=10`)
  })

  it('reads the totals and leaves empty filters out', async () => {
    expect(duesTotalsQuery({})).toBe('')
    expect(duesTotalsQuery({ from: '2026-01-01', to: '2026-12-31', courseId: 'c1' })).toBe('from=2026-01-01&to=2026-12-31&courseId=c1')
    await duesApi.totals(P)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/dues/totals`)
    await duesApi.totals(P, { from: '2026-01-01', courseId: 'c1' })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/dues/totals?from=2026-01-01&courseId=c1`)
  })

  it('builds the export addresses with the KVKK flag always true', () => {
    expect(duesExportPath(P, C, { from: '2026-11-01', to: '2026-11-30' })).toBe(`${BASE}/export?from=2026-11-01&to=2026-11-30&acknowledgeKvkk=true`)
    expect(duesExportPath(P, null, { from: '2026-11-01' })).toBe(`/api/v1/providers/${P}/dues/export?from=2026-11-01&acknowledgeKvkk=true`)
  })

  it('downloads through downloadFile (token in the header, never in the address)', async () => {
    await duesApi.exportCourse(P, C, { from: '2026-11-01' })
    expect(downloadFile).toHaveBeenLastCalledWith(`${BASE}/export?from=2026-11-01&acknowledgeKvkk=true`, 'kursbul-aidat.xlsx')
    await duesApi.exportAll(P, { from: '2026-11-01', to: '2026-11-30' })
    expect(downloadFile).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/dues/export?from=2026-11-01&to=2026-11-30&acknowledgeKvkk=true`, 'kursbul-aidat.xlsx')
  })
})

describe('payment reminder of a monthly course', () => {
  it('reads, saves and turns off the reminder on the course path, never a /me address', async () => {
    await duesApi.reminder(P, C)
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/reminder`)
    await duesApi.saveReminder(P, C, { startDay: 1, endDay: 5 })
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/reminder`, { method: 'PUT', body: { startDay: 1, endDay: 5 } })
    await duesApi.removeReminder(P, C)
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/reminder`, { method: 'DELETE' })
    for (const [path] of mockApi.mock.calls) expect(path).not.toContain('/me')
  })
})

describe('paid-until view and multi-period names (doc 33)', () => {
  it('reads the status view with its filters and leaves empty ones out', async () => {
    expect(duesStatusQuery({})).toBe('page=0&size=20')
    expect(duesStatusQuery({ courseId: 'c1', overdueOnly: true, page: 2, size: 50 })).toBe('courseId=c1&overdueOnly=true&page=2&size=50')
    expect(duesStatusQuery({ overdueOnly: false })).toBe('page=0&size=20')
    await duesApi.status(P, { overdueOnly: true })
    const path = mockApi.mock.calls.at(-1)![0] as string
    expect(path).toBe(`/api/v1/providers/${P}/dues/status?overdueOnly=true&page=0&size=20`)
    expect(path).not.toContain('/me')
  })

  it('sends periodLabels parallel to periods in the multi-period body', async () => {
    await duesApi.multiPeriod(P, C, { studentId: 's1', periods: ['2026-09-14', '2027-02-01'], periodLabels: ['Güz dönemi', ''] })
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/multi-period`, {
      method: 'POST',
      body: { studentId: 's1', periods: ['2026-09-14', '2027-02-01'], periodLabels: ['Güz dönemi', ''] },
    })
  })
})
