import { describe, expect, it } from 'vitest'
import { parseSearchQuery, serializeSearch, withDeliveryMode, withTypesAndBranches } from './filters'

describe('in person and online chips', () => {
  it('both picked is kept (both chips stay pressed) and survives the address', () => {
    const f = withDeliveryMode(withDeliveryMode({}, 'IN_PERSON', true), 'ONLINE', true)
    expect(f.deliveryModes).toEqual(['IN_PERSON', 'ONLINE'])
    expect(parseSearchQuery(serializeSearch({ filters: f, view: 'list', page: 1 })).filters.deliveryModes).toEqual(['IN_PERSON', 'ONLINE'])
  })

  it('in person alone survives the address', () => {
    const f = withDeliveryMode({}, 'IN_PERSON', true)
    expect(parseSearchQuery(serializeSearch({ filters: f, view: 'list', page: 1 })).filters.deliveryModes).toEqual(['IN_PERSON'])
  })
})

describe('types and branches together', () => {
  it('sets both lists and drops categories and sub-branches', () => {
    expect(withTypesAndBranches({ categoryIds: [1], subBranchIds: [2], age: 9 }, ['SPORTS'], [7, 3])).toEqual({ age: 9, types: ['SPORTS'], branchIds: [3, 7] })
    expect(withTypesAndBranches({ types: ['ART'], branchIds: [1] }, [], [])).toEqual({})
  })
})
