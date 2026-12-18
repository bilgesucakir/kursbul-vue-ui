import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { lang, setLang, t } from '@/i18n'
import { setTheme, THEME_KEY } from '@/theme'
import AppearanceSection from './AppearanceSection.vue'

describe('Profilim, Görünüm', () => {
  beforeEach(() => {
    setLang('tr')
    setTheme('device')
  })
  afterEach(() => {
    setLang('tr')
    setTheme('device')
    localStorage.removeItem('kursbul.lang')
  })

  it('offers Türkçe / English and Cihaz / Koyu / Açık as segmented choices with the current one pressed', () => {
    const w = mount(AppearanceSection)
    expect(w.get('h2').text()).toBe(t.appearance.title)
    const pressed = w.findAll('button[aria-pressed="true"]').map((b) => b.text())
    expect(pressed).toEqual(['Türkçe', 'Cihaz'])
    expect(w.findAll('.seg')).toHaveLength(2)
    expect(w.findAll('button')).toHaveLength(5)
  })

  it('English applies at once and is remembered on this device', async () => {
    const w = mount(AppearanceSection)
    await w.get('[data-test="lang-en"]').trigger('click')
    expect(lang.value).toBe('en')
    expect(document.documentElement.lang).toBe('en')
    expect(localStorage.getItem('kursbul.lang')).toBe('en')
    expect(w.get('h2').text()).toBe('Appearance')
  })

  it('Koyu and Açık force the theme, Cihaz hands it back to the device', async () => {
    const w = mount(AppearanceSection)
    await w.get('[data-test="theme-dark"]').trigger('click')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')
    expect(w.get('[data-test="theme-dark"]').attributes('aria-pressed')).toBe('true')
    await w.get('[data-test="theme-light"]').trigger('click')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    await w.get('[data-test="theme-device"]').trigger('click')
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
  })
})
