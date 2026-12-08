import { beforeAll, describe, expect, it } from 'vitest'
import { setLang } from '@/i18n'
import { formatLira, formatPhone } from './format'

beforeAll(() => setLang('tr'))

describe('formatLira', () => {
  it('writes whole amounts without decimals and others with two', () => {
    expect(formatLira(1800)).toBe('1.800 TL')
    expect(formatLira(1250.5)).toBe('1.250,50 TL')
    expect(formatLira(1250.55)).toBe('1.250,55 TL')
    expect(formatLira(0)).toBe('0 TL')
  })
})

describe('formatPhone', () => {
  it('groups a Turkish number and leaves anything else as it is', () => {
    expect(formatPhone('+908500000001')).toBe('+90 850 000 00 01')
    expect(formatPhone(' +905321234567 ')).toBe('+90 532 123 45 67')
    expect(formatPhone('0212 555 00 00')).toBe('0212 555 00 00')
  })
})
