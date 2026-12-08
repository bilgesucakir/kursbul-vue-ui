import { describe, expect, it } from 'vitest'
import { MAX_INTERESTS, branchName, filterByName, sameSelection, sortByName, toggleInterest } from './interests'

const b = (id: number, nameTr: string, nameEn = nameTr) => ({ id, nameTr, nameEn })

describe('toggleInterest', () => {
  it('adds and removes without touching the list it was given', () => {
    const before = [1, 2]
    expect(toggleInterest(before, 3, true)).toEqual({ ids: [1, 2, 3], blocked: false })
    expect(toggleInterest(before, 1, false)).toEqual({ ids: [2], blocked: false })
    expect(before).toEqual([1, 2])
  })

  it('blocks the 21st choice and says so', () => {
    const full = Array.from({ length: MAX_INTERESTS }, (_, i) => i + 1)
    expect(MAX_INTERESTS).toBe(20)
    expect(toggleInterest(full, 99, true)).toEqual({ ids: full, blocked: true })
    // the 20th is fine, and a branch already chosen can still be ticked or removed at the limit
    expect(toggleInterest(full.slice(0, 19), 99, true).blocked).toBe(false)
    expect(toggleInterest(full, 5, true)).toEqual({ ids: full, blocked: false })
    expect(toggleInterest(full, 5, false).ids).toHaveLength(19)
  })

  it('ignores a repeat and an untick of something not chosen', () => {
    expect(toggleInterest([1], 1, true).ids).toEqual([1])
    expect(toggleInterest([1], 7, false).ids).toEqual([1])
  })
})

describe('sameSelection', () => {
  it('compares as a set: order and repeats do not matter', () => {
    expect(sameSelection([1, 2, 3], [3, 1, 2])).toBe(true)
    expect(sameSelection([1, 1, 2], [2, 1])).toBe(true)
    expect(sameSelection([], [])).toBe(true)
    expect(sameSelection([1, 2], [1])).toBe(false)
    expect(sameSelection([1, 2], [1, 3])).toBe(false)
  })
})

describe('names', () => {
  it('uses the name of the active language', () => {
    expect(branchName(b(1, 'Yüzme', 'Swimming'), 'tr')).toBe('Yüzme')
    expect(branchName(b(1, 'Yüzme', 'Swimming'), 'en')).toBe('Swimming')
  })

  it('sorts in the alphabet of the language and leaves the input alone', () => {
    const list = [b(1, 'Satranç'), b(2, 'Çizim'), b(3, 'Zeka'), b(4, 'Basketbol'), b(5, 'Şan')]
    expect(sortByName(list, 'tr').map((x) => x.nameTr)).toEqual(['Basketbol', 'Çizim', 'Satranç', 'Şan', 'Zeka'])
    expect(list[0]!.nameTr).toBe('Satranç')
  })

  it('filters with Turkish lower-casing: I finds ı, İ finds i', () => {
    const list = [b(1, 'Isı Bilimi'), b(2, 'İngilizce'), b(3, 'Yüzme')]
    expect(filterByName(list, 'ISI', 'tr').map((x) => x.id)).toEqual([1])
    expect(filterByName(list, 'İNG', 'tr').map((x) => x.id)).toEqual([2])
    expect(filterByName(list, 'yüz', 'tr').map((x) => x.id)).toEqual([3])
  })

  it('keeps everything for an empty search, trims it, and searches the English name in English', () => {
    const list = [b(1, 'Yüzme', 'Swimming'), b(2, 'Dans', 'Dance')]
    expect(filterByName(list, '   ', 'tr')).toHaveLength(2)
    expect(filterByName(list, ' swim ', 'en').map((x) => x.id)).toEqual([1])
    expect(filterByName(list, 'swim', 'tr')).toEqual([])
  })
})
