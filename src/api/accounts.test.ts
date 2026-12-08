import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from './client'
import { accountApi } from './auth'

// Never a real server: only the wrapper's own functions are replaced.
vi.mock('./client', async (original) => ({ ...(await original<typeof import('./client')>()), api: vi.fn() }))

const mockApi = vi.mocked(api)
const A = 'acc-1'
const BASE = `/api/v1/accounts/${A}/branch-interests`

beforeEach(() => {
  mockApi.mockReset()
  mockApi.mockResolvedValue(undefined as never)
})

describe('branch interests endpoints (doc 17)', () => {
  it('reads the list with a GET on the account address, never a /me address', async () => {
    await accountApi.branchInterests(A)
    expect(mockApi).toHaveBeenLastCalledWith(BASE)
    expect(String(mockApi.mock.calls[0]![0])).not.toContain('/me')
  })

  it('replaces the whole set with a PUT of branchIds, an empty list clears it', async () => {
    await accountApi.setBranchInterests(A, [1, 5, 9])
    expect(mockApi).toHaveBeenLastCalledWith(BASE, { method: 'PUT', body: { branchIds: [1, 5, 9] } })
    await accountApi.setBranchInterests(A, [])
    expect(mockApi).toHaveBeenLastCalledWith(BASE, { method: 'PUT', body: { branchIds: [] } })
  })

  it('encodes the account id in the address', async () => {
    await accountApi.branchInterests('a/b')
    expect(mockApi).toHaveBeenLastCalledWith('/api/v1/accounts/a%2Fb/branch-interests')
  })
})
