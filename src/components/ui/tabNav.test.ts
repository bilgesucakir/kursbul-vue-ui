import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import TabNav from './TabNav.vue'

const items = [
  { to: '/a', label: 'Bir' },
  { to: '/b', label: 'İki' },
  { to: '/c', label: 'Üç' },
]

async function mountTabs(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
  await router.push(path)
  await router.isReady()
  const w = mount(TabNav, { props: { items, label: 'Sekmeler' }, global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { w, router }
}

describe('TabNav on a phone: one row that scrolls sideways', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('keeps every tab as a link in one list, the current one marked', async () => {
    const { w } = await mountTabs('/b')
    expect(w.findAll('li a').map((a) => a.text())).toEqual(['Bir', 'İki', 'Üç'])
    expect(w.get('a[aria-current]').text()).toBe('İki')
  })

  it('fades the edge that has more tabs, and scrolls the current tab into view on load', async () => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(600)
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300)
    vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockReturnValue(450)
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(60)
    const { w } = await mountTabs('/c')
    const ul = w.get('ul').element as HTMLElement
    // centred on the current tab: 450 - (300 - 60) / 2
    expect(ul.scrollLeft).toBe(330)
    // jsdom reports scrollLeft 330 of a 600 wide, 300 visible row: more before, nothing more after
    await w.get('ul').trigger('scroll')
    expect(w.classes()).toContain('more-before')
    expect(w.classes()).not.toContain('more-after')
  })

  it('has no fade when everything fits', async () => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(200)
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300)
    const { w } = await mountTabs('/a')
    expect(w.classes()).not.toContain('more-before')
    expect(w.classes()).not.toContain('more-after')
  })
})
