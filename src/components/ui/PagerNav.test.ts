import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import PagerNav from './PagerNav.vue'
import { setLang, t } from '@/i18n'

setLang('tr')

async function mountPager(props: { totalPages: number; page?: number }, url = '/list') {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/list', component: { template: '<div />' } }] })
  await router.push(url)
  await router.isReady()
  return mount(PagerNav, { props, global: { plugins: [router] } })
}

describe('PagerNav', () => {
  it('shows "1" with both arrows disabled when there is one page', async () => {
    const w = await mountPager({ totalPages: 1 })
    expect(w.find('nav.pager').exists()).toBe(true)
    expect(w.findAll('a')).toHaveLength(1)
    expect(w.findAll('.off')).toHaveLength(2)
    expect(w.get('a').text()).toBe('1')
    expect(w.get('a').attributes('aria-current')).toBe('page')
  })

  it('is hidden when there are no pages', async () => {
    const w = await mountPager({ totalPages: 0 })
    expect(w.find('nav').exists()).toBe(false)
  })

  it('links the arrows to the neighbour pages by the query', async () => {
    const w = await mountPager({ totalPages: 5 }, '/list?page=3')
    expect(w.get('a[rel="prev"]').attributes('href')).toBe('/list?page=2')
    expect(w.get('a[rel="next"]').attributes('href')).toBe('/list?page=4')
    expect(w.get('a[rel="prev"]').attributes('aria-label')).toBe(t.pager.prev)
  })

  it('local mode: buttons emit the new page, the first page has no previous', async () => {
    const w = await mountPager({ totalPages: 3, page: 1 })
    expect(w.find('a').exists()).toBe(false)
    expect(w.find('[data-test="pager-prev"]').exists()).toBe(false)
    await w.get('[data-test="pager-next"]').trigger('click')
    expect(w.emitted('update:page')?.[0]).toEqual([2])
    await w.get('button[aria-label="' + t.pager.page(3) + '"]').trigger('click')
    expect(w.emitted('update:page')?.[1]).toEqual([3])
  })
})
