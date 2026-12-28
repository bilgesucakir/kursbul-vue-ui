import { describe, expect, it, vi } from 'vitest'
import { allRows } from './allRows'

describe('allRows', () => {
  it('reads every page in order', async () => {
    const read = vi.fn(async (page: number) => ({ items: [page * 2, page * 2 + 1], totalPages: 3 }))
    expect(await allRows(read)).toEqual([0, 1, 2, 3, 4, 5])
    expect(read).toHaveBeenCalledTimes(3)
  })
  it('asks once for an empty list', async () => {
    const read = vi.fn(async () => ({ items: [], totalPages: 0 }))
    expect(await allRows(read)).toEqual([])
    expect(read).toHaveBeenCalledTimes(1)
  })
})
