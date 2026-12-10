import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from './client'
import { courseApi } from './courses'
import { courseJoinApi } from './courseJoins'

// Never a real server: only the wrapper's own function is replaced.
vi.mock('./client', async (original) => ({ ...(await original<typeof import('./client')>()), api: vi.fn() }))

const mockApi = vi.mocked(api)
const P = 'prov-1'

beforeEach(() => {
  mockApi.mockReset()
  mockApi.mockResolvedValue(undefined as never)
})

describe('course counts and per-course join count (docs 16 and 31)', () => {
  it('reads the numbers of the status tabs in one request, with an optional type', async () => {
    await courseApi.counts(P)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/courses/counts`)
    await courseApi.counts(P, 'SPORTS')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/courses/counts?type=SPORTS`)
  })

  it('counts pending joins for the kurum or for one course', async () => {
    await courseJoinApi.count(P)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/course-joins/count`)
    await courseJoinApi.count(P, 'c/1')
    const path = mockApi.mock.calls.at(-1)![0] as string
    expect(path).toBe(`/api/v1/providers/${P}/course-joins/count?courseId=c%2F1`)
    expect(path).not.toContain('/me')
  })
})
