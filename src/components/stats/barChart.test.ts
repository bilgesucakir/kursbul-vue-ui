import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { setLang } from '@/i18n'
import BarChart from './BarChart.vue'

const points = [
  { start: '2026-11-30', value: 2 },
  { start: '2026-12-07', value: 0 },
  { start: '2026-12-14', value: 1 },
]

describe('BarChart', () => {
  it('draws one focusable bar per bucket, with axes', () => {
    setLang('tr')
    const w = mount(BarChart, { props: { points, label: 'Özet' } })
    expect(w.findAll('[data-test=bar]')).toHaveLength(3)
    expect(w.find('svg').attributes('role')).toBe('img')
    expect(w.find('svg').attributes('aria-label')).toBe('Özet')
    expect(w.findAll('[data-test=y-tick]').map((x) => x.text())).toEqual(['0', '1', '2'])
    expect(w.findAll('[data-test=x-label]')[0]!.text()).toBe('30 Kas')
  })
  it('shows the date and count in a tooltip on focus and hides it on blur', async () => {
    setLang('tr')
    const w = mount(BarChart, { props: { points, label: 'x' } })
    expect(w.find('[data-test=tooltip]').exists()).toBe(false)
    await w.findAll('[data-test=bar]')[0]!.trigger('focus')
    expect(w.find('[data-test=tooltip]').text()).toBe('30 Kas 2026: 2 başvuru')
    await w.findAll('[data-test=bar]')[0]!.trigger('blur')
    expect(w.find('[data-test=tooltip]').exists()).toBe(false)
  })
  it('speaks English and moves between bars with the arrow keys', async () => {
    setLang('en')
    const w = mount(BarChart, { props: { points, label: 'x' }, attachTo: document.body })
    const bars = w.findAll('[data-test=bar]')
    await bars[2]!.trigger('mouseenter')
    expect(w.find('[data-test=tooltip]').text()).toBe('14 Dec 2026: 1 application')
    await bars[0]!.trigger('keydown', { key: 'ArrowRight' })
    await w.vm.$nextTick()
    expect(document.activeElement).toBe(bars[1]!.element)
    w.unmount()
    setLang('tr')
  })
  it('shows a stub for a zero bucket', () => {
    const w = mount(BarChart, { props: { points, label: 'x' } })
    expect(w.findAll('[data-test=bar] rect.bar')[1]!.classes()).toContain('zero')
  })
})
