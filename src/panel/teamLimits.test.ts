import { describe, expect, it } from 'vitest'
import { isOnlyOwner, managerLimit } from './teamLimits'

describe('isOnlyOwner', () => {
  const staff = { accountId: 's', role: 'STAFF' }
  it('is true for the single owner', () => {
    expect(isOnlyOwner([{ accountId: 'o', role: 'OWNER' }, staff], 'o')).toBe(true)
  })
  it('is false when there are two owners', () => {
    const list = [{ accountId: 'o', role: 'OWNER' }, { accountId: 'p', role: 'OWNER' }, staff]
    expect(isOnlyOwner(list, 'o')).toBe(false)
  })
  it('is false for staff', () => {
    expect(isOnlyOwner([{ accountId: 'o', role: 'OWNER' }, staff], 's')).toBe(false)
  })
})

describe('managerLimit', () => {
  it('is full only when enforced and used reaches the limit', () => {
    const e = [{ key: 'MAX_MANAGERS', limit: 1, used: 1 }] as never
    expect(managerLimit({ enforce: true, entitlements: e }).full).toBe(true)
    expect(managerLimit({ enforce: false, entitlements: e }).full).toBe(false)
  })
})
