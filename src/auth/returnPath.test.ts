import { describe, expect, it } from 'vitest'
import { loginLocation, safeReturnPath } from './returnPath'

describe('the path to return to after sign-in', () => {
  it('accepts a path inside the site, with its query', () => {
    expect(safeReturnPath('/courses/abc')).toBe('/courses/abc')
    expect(safeReturnPath('/courses?types=SPORTS&page=2')).toBe('/courses?types=SPORTS&page=2')
    expect(safeReturnPath(['/saved'])).toBe('/saved')
  })

  it('refuses anything that could send the person elsewhere', () => {
    for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)', 'courses', '', '/a\nb', null, undefined, 42]) {
      expect(safeReturnPath(bad)).toBeNull()
    }
    expect(safeReturnPath(`/${'a'.repeat(600)}`)).toBeNull()
  })

  it('never returns to a sign-in page (that would loop)', () => {
    for (const p of ['/login', '/login?redirect=/x', '/register', '/forgot-password', '/verify-email', '/social-signup']) {
      expect(safeReturnPath(p)).toBeNull()
    }
  })

  it('builds the sign-in address with the way back, or plain when the path is not safe', () => {
    expect(loginLocation('/courses/abc/apply')).toEqual({ path: '/login', query: { redirect: '/courses/abc/apply' } })
    expect(loginLocation('//evil.example')).toEqual({ path: '/login' })
  })
})
