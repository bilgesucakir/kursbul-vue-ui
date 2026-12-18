import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { applyTheme, readTheme, setTheme, theme, THEME_KEY } from './theme'

describe('theme choice (Profilim, Görünüm)', () => {
  beforeEach(() => {
    localStorage.removeItem(THEME_KEY)
    document.documentElement.removeAttribute('data-theme')
  })
  afterEach(() => setTheme('device'))

  it('follows the device when nothing is stored, or the stored value is not ours', () => {
    expect(readTheme()).toBe('device')
    localStorage.setItem(THEME_KEY, 'purple')
    expect(readTheme()).toBe('device')
  })

  it('reads Koyu and Açık back', () => {
    localStorage.setItem(THEME_KEY, 'dark')
    expect(readTheme()).toBe('dark')
    localStorage.setItem(THEME_KEY, 'light')
    expect(readTheme()).toBe('light')
  })

  it('a blocked storage means the device decides', () => {
    const blocked = { getItem: () => { throw new Error('blocked') } }
    expect(readTheme(blocked)).toBe('device')
    expect(readTheme(null)).toBe('device')
  })

  it('sets data-theme on <html> for dark and light, and removes it for the device', () => {
    applyTheme('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    applyTheme('light')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    applyTheme('device')
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
  })

  it('setTheme applies at once and remembers the choice on this device', () => {
    setTheme('dark')
    expect(theme.value).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')
    setTheme('light')
    expect(localStorage.getItem(THEME_KEY)).toBe('light')
    setTheme('device')
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
  })
})
