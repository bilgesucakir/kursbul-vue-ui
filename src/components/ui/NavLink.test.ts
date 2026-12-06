import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import NavLink from './NavLink.vue'

const Empty = { template: '<div />' }

async function at(path: string, props: { to: string; exact?: boolean; current?: boolean }) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['/panel', '/panel/provider', '/panel/provider/locations'].map((p) => ({ path: p, component: Empty })),
  })
  await router.push(path)
  await router.isReady()
  return mount(NavLink, { props, slots: { default: 'x' }, global: { plugins: [router] } })
}

describe('NavLink', () => {
  it('marks its own page as current', async () => {
    const w = await at('/panel/provider/locations', { to: '/panel/provider/locations' })
    expect(w.find('a').attributes('aria-current')).toBe('page')
  })

  it('does not mark other pages', async () => {
    const w = await at('/panel/provider/locations', { to: '/panel/provider', exact: true })
    expect(w.find('a').attributes('aria-current')).toBeUndefined()
  })

  it('lets current override the check', async () => {
    const w = await at('/panel/provider', { to: '/panel/provider', current: false })
    expect(w.find('a').attributes('aria-current')).toBeUndefined()
  })
})
