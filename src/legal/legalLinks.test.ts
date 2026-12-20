import { describe, expect, it } from 'vitest'
import { sitePath } from './legalLinks'

describe('sitePath', () => {
  it('turns our own legal addresses into paths, so localhost opens its own copy', () => {
    expect(sitePath('https://kursbul.app/yasal/kullanim-kosullari')).toBe('/yasal/kullanim-kosullari')
    expect(sitePath('https://www.kursbul.app/en/legal/terms-of-use#3')).toBe('/en/legal/terms-of-use#3')
  })
  it('leaves other addresses alone', () => {
    expect(sitePath('https://example.com/yasal/x')).toBeNull()
    expect(sitePath('https://kursbul.app/courses')).toBeNull()
    expect(sitePath('javascript:alert(1)')).toBeNull()
    expect(sitePath(undefined)).toBeNull()
  })
})
