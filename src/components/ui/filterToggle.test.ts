import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { t } from '@/i18n'
import FilterFold from './FilterFold.vue'
import FilterToggle from './FilterToggle.vue'

describe('FilterToggle (the one funnel button)', () => {
  const mountToggle = (filled: boolean, expanded = false) => mount(FilterToggle, { props: { filled, expanded, controls: 'fold' } })

  it('is a button named "Filtreler" that controls the fold and says if it is open', () => {
    const b = mountToggle(false, true)
    expect(b.element.tagName).toBe('BUTTON')
    expect(b.attributes('type')).toBe('button')
    expect(b.attributes('aria-label')).toBe(t.filterUi.toggle)
    expect(b.attributes('aria-controls')).toBe('fold')
    expect(b.attributes('aria-expanded')).toBe('true')
  })

  it('the funnel is an outline while no filter is set and filled while one is', () => {
    const empty = mountToggle(false)
    expect(empty.get('svg').attributes('fill')).toBe('none')
    expect(empty.classes()).not.toContain('filled')
    expect(empty.attributes('data-filled')).toBe('false')
    const set = mountToggle(true)
    expect(set.get('svg').attributes('fill')).toBe('currentColor')
    expect(set.classes()).toContain('filled')
    expect(set.attributes('data-filled')).toBe('true')
  })

  it('tells the page it was tapped', async () => {
    let taps = 0
    const b = mount(FilterToggle, { props: { filled: false, expanded: false, controls: 'x' }, attrs: { onClick: () => taps++ } })
    await b.trigger('click')
    expect(taps).toBe(1)
  })
})

describe('FilterFold (the fields behind it)', () => {
  it('shows its fields, open or not, in the DOM (phones hide it with CSS; wide screens always show it)', () => {
    const f = mount(FilterFold, { props: { id: 'fold', open: false }, slots: { default: '<select><option>a</option></select>' } })
    expect(f.attributes('id')).toBe('fold')
    expect(f.classes()).not.toContain('open')
    expect(f.find('select').exists()).toBe(true)
    expect(f.attributes('aria-label')).toBe(t.filterUi.groups)
  })

  it('has the open class while open', () => {
    const f = mount(FilterFold, { props: { id: 'fold', open: true } })
    expect(f.classes()).toContain('open')
  })
})
