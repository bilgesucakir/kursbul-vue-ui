import { describe, expect, it } from 'vitest'
import { deliveryOf, parseSearchQuery, serializeSearch, withDelivery, withTypesAndBranches } from './filters'

describe('in person or online', () => {
  it('shows the truth of the request', () => {
    expect(deliveryOf({})).toBe('ANY')
    expect(deliveryOf({ online: true })).toBe('ONLINE')
    expect(deliveryOf({ online: false })).toBe('IN_PERSON')
    // a place without includeOnline already leaves online courses out
    expect(deliveryOf({ cityId: 34 })).toBe('IN_PERSON')
    expect(deliveryOf({ cityId: 34, includeOnline: true })).toBe('ANY')
  })

  it('sets online, and with a place "Fark etmez" asks for online courses too', () => {
    expect(withDelivery({ cityId: 34 }, 'ONLINE')).toEqual({ online: true })
    expect(withDelivery({ cityId: 34, includeOnline: true }, 'IN_PERSON')).toEqual({ cityId: 34, online: false })
    expect(withDelivery({ cityId: 34 }, 'ANY')).toEqual({ cityId: 34, includeOnline: true })
    expect(withDelivery({ online: true }, 'ANY')).toEqual({})
  })

  it('online=false survives the address', () => {
    const f = withDelivery({}, 'IN_PERSON')
    expect(parseSearchQuery(serializeSearch({ filters: f, view: 'list', page: 1 } as never)).filters.online).toBe(false)
  })
})

describe('types and branches together', () => {
  it('sets both lists and drops categories and sub-branches', () => {
    expect(withTypesAndBranches({ categoryIds: [1], subBranchIds: [2], age: 9 }, ['SPORTS'], [7, 3])).toEqual({ age: 9, types: ['SPORTS'], branchIds: [3, 7] })
    expect(withTypesAndBranches({ types: ['ART'], branchIds: [1] }, [], [])).toEqual({})
  })
})
