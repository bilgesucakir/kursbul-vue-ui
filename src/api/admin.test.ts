import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, api } from './client'
import { adminApi, onTwoFactorRequired, query, twoFactorApi } from './admin'

// Never a real server: only the wrapper's own function is replaced.
vi.mock('./client', async (original) => ({ ...(await original<typeof import('./client')>()), api: vi.fn() }))

const mockApi = vi.mocked(api)
const B = '/api/v1/admin'

beforeEach(() => {
  mockApi.mockReset()
  mockApi.mockResolvedValue(undefined as never)
})

describe('transit stops and branch promotion', () => {
  it('replaces the stops of a location with PUT {note, stops}', async () => {
    await adminApi.replaceTransitStops('p 1', 'l1', { note: 'n', stops: [] })
    expect(mockApi).toHaveBeenLastCalledWith(`${B}/providers/p%201/locations/l1/transit-stops`, { method: 'PUT', body: { note: 'n', stops: [] } })
  })

  it('promotes a custom branch name with POST', async () => {
    await adminApi.promoteCustomBranch({ type: 'SPORTS', name: 'Okçuluk', targetBranchId: 2 })
    expect(mockApi).toHaveBeenLastCalledWith(`${B}/custom-branches/promote`, { method: 'POST', body: { type: 'SPORTS', name: 'Okçuluk', targetBranchId: 2 } })
  })
})

describe('admin lists', () => {
  it('sends a 0-based page and only the filters that have a value', async () => {
    await adminApi.reports({ status: 'OPEN', targetType: undefined }, 3, 20)
    expect(mockApi).toHaveBeenLastCalledWith(`${B}/reports?status=OPEN&page=2&size=20`)
  })

  it('keeps an email out of every address: the lookup sends it in the body', async () => {
    await adminApi.lookupAccount('someone@example.test')
    expect(mockApi).toHaveBeenLastCalledWith(`${B}/accounts/lookup`, { method: 'POST', body: { email: 'someone@example.test' } })
    expect(String(mockApi.mock.calls[0]![0])).not.toContain('@')
  })

  it('has no email or phone parameter for the account list (the API refuses them)', async () => {
    await adminApi.accounts({ type: 'USER', status: 'DISABLED', q: 'ayse' }, 1)
    const url = String(mockApi.mock.calls[0]![0])
    expect(url).toContain('type=USER')
    expect(url).toContain('q=ayse')
    expect(url).not.toMatch(/email|phone/)
  })

  it('query() leaves out empty values', () => {
    expect(query({ a: '', b: undefined, c: null, d: 0, e: false })).toBe('?d=0&e=false')
    expect(query({})).toBe('')
  })
})

describe('admin actions', () => {
  it('resolve and dismiss are POSTs with the trimmed note, an empty body without one', async () => {
    await adminApi.resolveReport('r1', '  done  ')
    expect(mockApi).toHaveBeenLastCalledWith(`${B}/reports/r1/resolve`, { method: 'POST', body: { note: 'done' } })
    await adminApi.dismissReport('r1', '   ')
    expect(mockApi).toHaveBeenLastCalledWith(`${B}/reports/r1/dismiss`, { method: 'POST', body: {} })
  })

  it('edits are PATCH with note, version and changes; account edits have no version', async () => {
    await adminApi.editCourse('c1', { note: 'Düzeltme', version: 3, changes: { name: 'Yeni' } })
    expect(mockApi).toHaveBeenLastCalledWith(`${B}/courses/c1`, { method: 'PATCH', body: { note: 'Düzeltme', version: 3, changes: { name: 'Yeni' } } })
    await adminApi.editAccount('a1', { note: 'Düzeltme', changes: { firstName: 'Ada' } })
    expect(mockApi).toHaveBeenLastCalledWith(`${B}/accounts/a1`, { method: 'PATCH', body: { note: 'Düzeltme', changes: { firstName: 'Ada' } } })
  })

  it('deletes send the note in the body; the plan switch needs a note', async () => {
    await adminApi.deleteImage('i1', 'kötü görsel')
    expect(mockApi).toHaveBeenLastCalledWith(`${B}/images/i1`, { method: 'DELETE', body: { note: 'kötü görsel' } })
    await adminApi.deleteCourse('c1')
    expect(mockApi).toHaveBeenLastCalledWith(`${B}/courses/c1`, { method: 'DELETE', body: undefined })
    await adminApi.changePlan('p1', 'PRO', 'mağaza hatası')
    expect(mockApi).toHaveBeenLastCalledWith(`${B}/providers/p1/membership/plan`, { method: 'POST', body: { plan: 'PRO', note: 'mağaza hatası' } })
  })

  it('has the message removal, the hold release and the promotion routes', async () => {
    await adminApi.removeMessage('m1', 'x')
    expect(mockApi).toHaveBeenLastCalledWith(`${B}/messages/m1/remove`, { method: 'POST', body: { note: 'x' } })
    await adminApi.releaseCourseHold('c1')
    expect(mockApi).toHaveBeenLastCalledWith(`${B}/courses/c1/release-hold`, { method: 'POST', body: {} })
    await adminApi.endPromotion('pr1')
    expect(mockApi).toHaveBeenLastCalledWith(`${B}/promotions/pr1/end`, { method: 'POST' })
    await adminApi.deletePromotion('pr1')
    expect(mockApi).toHaveBeenLastCalledWith(`${B}/promotions/pr1`, { method: 'DELETE' })
  })

  it('encodes ids in the address', async () => {
    await adminApi.report('a/b')
    expect(mockApi).toHaveBeenLastCalledWith(`${B}/reports/a%2Fb`)
  })
})

describe('two-factor routes', () => {
  it('enrolment and confirm use the account address, never /me; verify is public and carries the challenge in the body', async () => {
    await twoFactorApi.startEnrolment('a1')
    expect(mockApi).toHaveBeenLastCalledWith('/api/v1/accounts/a1/two-factor/enrolment', { method: 'POST' })
    await twoFactorApi.confirm('a1', '123456')
    expect(mockApi).toHaveBeenLastCalledWith('/api/v1/accounts/a1/two-factor/confirm', { method: 'POST', body: { code: '123456' } })
    await twoFactorApi.verify('chal', '654321')
    const [path, opts] = mockApi.mock.calls.at(-1)!
    expect(path).toBe('/api/v1/auth/2fa/verify')
    expect(opts).toMatchObject({ method: 'POST', auth: false, body: { challengeToken: 'chal', code: '654321' } })
    expect(String(path)).not.toContain('chal')
  })
})

describe('403 ADMIN_2FA_REQUIRED', () => {
  it('calls the registered handler once and still throws the error', async () => {
    const handler = vi.fn()
    const stop = onTwoFactorRequired(handler)
    mockApi.mockRejectedValue(new ApiError(403, 'ADMIN_2FA_REQUIRED', 'x'))
    await expect(adminApi.overview()).rejects.toMatchObject({ code: 'ADMIN_2FA_REQUIRED' })
    expect(handler).toHaveBeenCalledTimes(1)
    stop()
  })

  it('does nothing for other errors', async () => {
    const handler = vi.fn()
    const stop = onTwoFactorRequired(handler)
    mockApi.mockRejectedValue(new ApiError(403, 'FORBIDDEN', 'x'))
    await expect(adminApi.overview()).rejects.toBeInstanceOf(ApiError)
    expect(handler).not.toHaveBeenCalled()
    stop()
  })
})
