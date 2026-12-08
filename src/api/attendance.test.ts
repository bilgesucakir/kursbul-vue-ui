import { beforeEach, describe, expect, it, vi } from 'vitest'
import { attendanceApi, attendanceExportPath, attendanceListQuery } from './attendance'
import { api } from './client'
import { downloadFile } from './download'

// Never a real server: only the wrapper's own functions are replaced.
vi.mock('./client', async (original) => ({ ...(await original<typeof import('./client')>()), api: vi.fn() }))
vi.mock('./download', () => ({ downloadFile: vi.fn() }))

const mockApi = vi.mocked(api)
const P = 'prov-1'
const C = 'course-1'
const BASE = `/api/v1/providers/${P}/courses/${C}/attendance`

beforeEach(() => {
  mockApi.mockReset()
  mockApi.mockResolvedValue(undefined as never)
  vi.mocked(downloadFile).mockReset()
})

describe('attendance endpoints (doc 32)', () => {
  it('lists with the filters in the query and leaves empty ones out', () => {
    expect(attendanceListQuery({})).toBe('page=0&size=20')
    expect(attendanceListQuery({ from: '2026-03-01', to: '2026-03-31', page: 2, size: 50 })).toBe('from=2026-03-01&to=2026-03-31&page=2&size=50')
  })

  it('uses provider and course ids in the path, never a /me address', async () => {
    await attendanceApi.list(P, C, { page: 1 })
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}?page=1&size=20`)
    await attendanceApi.get(P, C, 's/1')
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/s%2F1`)
    await attendanceApi.remove(P, C, 's1')
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/s1`, { method: 'DELETE' })
    for (const [path] of mockApi.mock.calls) expect(path).not.toContain('/me')
  })

  it('asks for the roster of the instant, or of now', async () => {
    await attendanceApi.roster(P, C, '2026-03-10T12:30:00Z')
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/roster?at=2026-03-10T12%3A30%3A00Z`)
    await attendanceApi.roster(P, C)
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/roster`)
  })

  it('creates with heldAt and entries, and updates as a full replace with the version', async () => {
    const entries = [{ studentId: 'a', present: true }]
    await attendanceApi.create(P, C, { heldAt: '2026-03-10T12:30:00Z', entries })
    expect(mockApi).toHaveBeenLastCalledWith(BASE, { method: 'POST', body: { heldAt: '2026-03-10T12:30:00Z', entries } })
    await attendanceApi.update(P, C, 's1', { version: 3, heldAt: '2026-03-10T12:30:00Z', entries })
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/s1`, { method: 'PUT', body: { version: 3, heldAt: '2026-03-10T12:30:00Z', entries } })
  })
})

describe('the export address', () => {
  it('has the range and the KVKK flag, and no token', () => {
    expect(attendanceExportPath(P, C, { from: '2026-03-01', to: '2026-03-31' })).toBe(`${BASE}/export?from=2026-03-01&to=2026-03-31&acknowledgeKvkk=true`)
  })

  it('leaves `to` out for one day', () => {
    expect(attendanceExportPath(P, C, { from: '2026-03-01' })).toBe(`${BASE}/export?from=2026-03-01&acknowledgeKvkk=true`)
    expect(attendanceExportPath(P, C, { from: '2026-03-01', to: '' })).not.toContain('to=')
  })

  it('downloads through the shared helper', async () => {
    vi.mocked(downloadFile).mockResolvedValue('kursbul-x.xlsx')
    await expect(attendanceApi.exportFile(P, C, { from: '2026-03-01' })).resolves.toBe('kursbul-x.xlsx')
    expect(downloadFile).toHaveBeenCalledWith(`${BASE}/export?from=2026-03-01&acknowledgeKvkk=true`, expect.stringMatching(/\.xlsx$/))
  })
})
