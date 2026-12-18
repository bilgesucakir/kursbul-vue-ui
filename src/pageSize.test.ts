import { afterEach, describe, expect, it, vi } from 'vitest'
import { BREAKPOINT_PHONE } from '@/constants'
import { LIST_SIZE_PHONE, LIST_SIZE_WIDE, listSizeFor } from './pageSize'

describe('page size on phones (owner, 2026-12-18)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('lists show 10 lines on a phone and 20 on a wide screen', () => {
    expect(LIST_SIZE_PHONE).toBe(10)
    expect(LIST_SIZE_WIDE).toBe(20)
    expect(listSizeFor(true)).toBe(10)
    expect(listSizeFor(false)).toBe(20)
  })

  it('the course search stays inside the API maximum of 20', () => {
    expect(Math.max(LIST_SIZE_PHONE, LIST_SIZE_WIDE)).toBeLessThanOrEqual(20)
  })

  async function sizeWhen(phone: boolean): Promise<number> {
    const queries: string[] = []
    vi.stubGlobal('matchMedia', (q: string) => {
      queries.push(q)
      return { matches: phone, media: q, addEventListener: () => {}, removeEventListener: () => {} }
    })
    vi.resetModules()
    const mod = await import('./pageSize')
    expect(queries).toEqual([`(max-width: ${BREAKPOINT_PHONE}px)`])
    return mod.LIST_SIZE
  }

  it('is decided once, from the phone breakpoint, when the app opens', async () => {
    expect(await sizeWhen(true)).toBe(10)
    expect(await sizeWhen(false)).toBe(20)
  })
})
