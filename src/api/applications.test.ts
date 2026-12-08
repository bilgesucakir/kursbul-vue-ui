import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from './client'
import { accountListQuery, applicationApi, providerApplicationApi, providerListQuery } from './applications'

// Never a real server: only the wrapper's own function is replaced.
vi.mock('./client', async (original) => ({ ...(await original<typeof import('./client')>()), api: vi.fn() }))

const mockApi = vi.mocked(api)
const A = 'acc-1'
const P = 'prov-1'

beforeEach(() => {
  mockApi.mockReset()
  mockApi.mockResolvedValue(undefined as never)
})

describe('applicant endpoints (doc 19)', () => {
  it('builds the list query and leaves empty filters out', () => {
    expect(accountListQuery({})).toBe('page=0&size=20')
    expect(accountListQuery({ status: 'ACCEPTED', page: 2, size: 5 })).toBe('status=ACCEPTED&page=2&size=5')
  })

  it('uses the account id in the path, never a /me address', async () => {
    await applicationApi.list(A, { status: 'SUBMITTED' })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/accounts/${A}/applications?status=SUBMITTED&page=0&size=20`)
    await applicationApi.get(A, 'a/1')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/accounts/${A}/applications/a%2F1`)
    await applicationApi.withdraw(A, 'a1')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/accounts/${A}/applications/a1/withdraw`, { method: 'POST' })
    await applicationApi.leave(A, 'a1')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/accounts/${A}/applications/a1/leave`, { method: 'POST' })
    await applicationApi.withdrawHealthConsent(A, 'a1')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/accounts/${A}/applications/a1/health-consent`, { method: 'DELETE' })
    for (const [path] of mockApi.mock.calls) expect(path).not.toContain('/me')
  })

  it('posts the application as the body, not in the address', async () => {
    const body = {
      courseId: 'c1',
      applicant: { firstName: 'Elif', lastName: 'Demir', birthDate: '2016-04-02', gender: null, phone: null, grade: null },
      relationship: 'CHILD' as const,
      consents: { privacyNoticeVersion: '2026-12-01' },
    }
    await applicationApi.submit(A, body)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/accounts/${A}/applications`, { method: 'POST', body })
    expect(String(mockApi.mock.calls[0]![0])).not.toContain('Elif')
  })
})

describe('provider endpoints (doc 19)', () => {
  it('builds the list query with unseen, sort and course', () => {
    expect(providerListQuery({})).toBe('page=0&size=20')
    expect(providerListQuery({ courseId: 'c1', status: 'IN_REVIEW', unseen: true, sort: 'OLDEST', page: 1, size: 50 })).toBe(
      'courseId=c1&status=IN_REVIEW&unseen=true&sort=OLDEST&page=1&size=50',
    )
    expect(providerListQuery({ unseen: false })).toBe('unseen=false&page=0&size=20')
  })

  it('lists for the kurum and for one course', async () => {
    await providerApplicationApi.list(P, { unseen: true, size: 1 })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/applications?unseen=true&page=0&size=1`)
    await providerApplicationApi.listForCourse(P, 'c1', { sort: 'NAME_ASC' })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/courses/c1/applications?sort=NAME_ASC&page=0&size=20`)
  })

  it('every action sends the version it read', async () => {
    await providerApplicationApi.get(P, 'a1')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/applications/a1`)
    await providerApplicationApi.review(P, 'a1', 3)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/applications/a1/review`, { method: 'POST', body: { version: 3 } })
    await providerApplicationApi.accept(P, 'a1', 4)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/applications/a1/accept`, { method: 'POST', body: { version: 4 } })
    await providerApplicationApi.tryoutInvitation(P, 'a1', { version: 5, tryoutAt: '2027-01-05T14:00:00Z', tryoutPlace: 'Salon' })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/applications/a1/tryout-invitation`, {
      method: 'POST',
      body: { version: 5, tryoutAt: '2027-01-05T14:00:00Z', tryoutPlace: 'Salon' },
    })
    await providerApplicationApi.reject(P, 'a1', { version: 6, reason: 'COURSE_FULL' })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/applications/a1/reject`, { method: 'POST', body: { version: 6, reason: 'COURSE_FULL' } })
    await providerApplicationApi.remove(P, 'a1', { version: 7 })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/applications/a1/remove`, { method: 'POST', body: { version: 7 } })
    for (const [path] of mockApi.mock.calls) expect(path).not.toContain('/me')
  })
})
