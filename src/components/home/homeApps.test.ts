import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import HomeApps from './HomeApps.vue'

const at = (appStore: string, googlePlay: string) => mount(HomeApps, { props: { appStore, googlePlay } })

describe('HomeApps', () => {
  it('shows both stores without a link while no app is published', () => {
    const w = at('', '')
    expect(w.findAll('.store')).toHaveLength(2)
    expect(w.find('a').exists()).toBe(false)
  })

  it('links only the store that has an address', () => {
    const w = at('https://apps.apple.com/tr/app/id1', '')
    expect(w.get('[data-test="home-app-store"]').attributes('href')).toBe('https://apps.apple.com/tr/app/id1')
    expect(w.get('[data-test="home-google-play"]').element.tagName).toBe('SPAN')
  })

  it('never links to anything but https', () => {
    expect(at('javascript:alert(1)', '').find('a').exists()).toBe(false)
  })
})
