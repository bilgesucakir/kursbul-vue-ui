import { describe, expect, it } from 'vitest'
import { socialHandle, socialLinks } from './socialLink'

describe('socialHandle', () => {
  it('reads the account name of the usual profile addresses', () => {
    expect(socialHandle('instagram', 'https://www.instagram.com/kursbul_demo/')).toBe('@kursbul_demo')
    expect(socialHandle('x', 'https://x.com/kursbul')).toBe('@kursbul')
    expect(socialHandle('tiktok', 'https://www.tiktok.com/@kursbul')).toBe('@kursbul')
    expect(socialHandle('youtube', 'https://www.youtube.com/@kursbul')).toBe('@kursbul')
    expect(socialHandle('linkedin', 'https://www.linkedin.com/company/kursbul/')).toBe('kursbul')
    expect(socialHandle('facebook', 'https://facebook.com/kursbul')).toBe('kursbul')
  })

  it('falls back to a short address for other shapes', () => {
    expect(socialHandle('youtube', 'https://www.youtube.com/channel/UC123')).toBe('youtube.com/channel/UC123')
    expect(socialHandle('other', 'https://example.org/')).toBe('example.org')
  })
})

describe('socialLinks', () => {
  it('keeps the form order and drops addresses that are not http(s)', () => {
    const links = socialLinks({ x: 'https://x.com/a', instagram: 'https://instagram.com/b', other: 'javascript:alert(1)' }, ['instagram', 'x', 'other'])
    expect(links.map((l) => [l.key, l.handle])).toEqual([['instagram', '@b'], ['x', '@a']])
  })
})
