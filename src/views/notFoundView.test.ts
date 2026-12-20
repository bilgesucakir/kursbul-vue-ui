import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import NotFoundView from './NotFoundView.vue'
import { t } from '@/i18n'

describe('NotFoundView (Design 3.0)', () => {
  it('opts in with design3 on the catch-all route', () => {
    const src = readFileSync(resolve(__dirname, '../router/index.ts'), 'utf8')
    const at = src.indexOf("name: 'notFound'")
    expect(src.slice(at, at + 200)).toContain('design3: true')
  })

  it('shows the band with the title, one line and the ways back', () => {
    const w = mount(NotFoundView, { global: { stubs: { RouterLink: RouterLinkStub } } })
    expect(w.find('.d3-theme.d3-page .band').exists()).toBe(true)
    expect(w.get('h1').text()).toBe(t.notFound.title)
    expect(w.text()).toContain(t.notFound.text)
    const links = w.findAllComponents(RouterLinkStub).map((l) => l.props('to'))
    expect(links).toEqual(['/courses', '/'])
  })
})
