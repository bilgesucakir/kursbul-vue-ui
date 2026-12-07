import { describe, expect, it } from 'vitest'
import { canChangeSummaryEmail, canDeleteProvider, canEditProvider, canManageTeam, visibleProviderPages } from './permissions'
import { managerLimit } from './teamLimits'

describe('owner and staff (docs/sides/provider.md section 5)', () => {
  it('both edit the kurum, its locations and pictures', () => {
    expect(canEditProvider('OWNER')).toBe(true)
    expect(canEditProvider('STAFF')).toBe(true)
  })

  it('only the owner manages the team, deletes the kurum and changes the summary email', () => {
    for (const can of [canManageTeam, canDeleteProvider, canChangeSummaryEmail]) {
      expect(can('OWNER')).toBe(true)
      expect(can('STAFF')).toBe(false)
      expect(can(null)).toBe(false)
      expect(can(undefined)).toBe(false)
    }
  })

  it('the menu: owners see all five pages, staff do not see Ayarlar', () => {
    expect(visibleProviderPages('OWNER')).toEqual(['info', 'locations', 'team', 'membership', 'settings'])
    expect(visibleProviderPages('STAFF')).toEqual(['info', 'locations', 'team', 'membership'])
    expect(visibleProviderPages(null)).not.toContain('settings')
  })
})

describe('managerLimit', () => {
  const ent = (limit: number | null, used: number) => [{ key: 'MAX_MANAGERS', enabled: true, limit, used }]

  it('is full when members plus invitations reach the limit while enforcement is on', () => {
    expect(managerLimit({ enforce: true, entitlements: ent(1, 1) })).toEqual({ enforced: true, limit: 1, used: 1, full: true })
    expect(managerLimit({ enforce: true, entitlements: ent(10, 3) }).full).toBe(false)
  })

  it('is never full before launch (enforcement off) or without a limit', () => {
    expect(managerLimit({ enforce: false, entitlements: ent(1, 1) }).full).toBe(false)
    expect(managerLimit({ enforce: true, entitlements: ent(null, 40) }).full).toBe(false)
    expect(managerLimit(null).full).toBe(false)
  })
})

describe('courses (API doc 16)', () => {
  it('owner and staff both manage courses; nobody else does', async () => {
    const { canManageCourses } = await import('./permissions')
    expect(canManageCourses('OWNER')).toBe(true)
    expect(canManageCourses('STAFF')).toBe(true)
    expect(canManageCourses(null)).toBe(false)
    expect(canManageCourses(undefined)).toBe(false)
  })
})
