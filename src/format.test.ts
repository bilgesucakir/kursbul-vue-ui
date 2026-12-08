import { beforeAll, describe, expect, it } from 'vitest'
import { setLang } from '@/i18n'
import { formatLira } from './format'

beforeAll(() => setLang('tr'))

describe('formatLira', () => {
  it('writes whole amounts without decimals and others with two', () => {
    expect(formatLira(1800)).toBe('1.800 TL')
    expect(formatLira(1250.5)).toBe('1.250,50 TL')
    expect(formatLira(1250.55)).toBe('1.250,55 TL')
    expect(formatLira(0)).toBe('0 TL')
  })
})
