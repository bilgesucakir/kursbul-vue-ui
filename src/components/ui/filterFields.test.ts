import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ActiveChips from './ActiveChips.vue'
import FilterFields from './FilterFields.vue'
import FilterSelect from './FilterSelect.vue'
import MoreFilters from './MoreFilters.vue'
import { clearTarget, fieldChips, queryWithout, rangeChipLabel } from './filterFields'
import type { FilterField } from './filterFields'
import { t } from '@/i18n'

const field = (over: Partial<FilterField> = {}): FilterField => ({
  key: 'status',
  id: 'f-status',
  name: 'Durum',
  value: '',
  options: [
    { value: 'A', label: 'Yayında' },
    { value: 'B', label: 'Taslak' },
  ],
  set: () => {},
  test: 'filter-status',
  ...over,
})

describe('filterFields helpers (patterns "Filter group" and "Active filter")', () => {
  it('makes one chip per set field, the search text first, "Name: choice"', () => {
    const chips = fieldChips([field({ value: 'A' }), field({ key: 'x', value: '' })], 'voley')
    expect(chips).toEqual([
      { key: 'q', label: 'voley' },
      { key: 'status', label: 'Durum: Yayında' },
    ])
    expect(fieldChips([field()])).toEqual([])
  })

  it('writes the value itself when the option is unknown', () => {
    expect(fieldChips([field({ value: 'Z' })])[0].label).toBe('Durum: Z')
  })

  it('builds the date-range chip text', () => {
    const day = (s: string) => 'g' + s
    expect(rangeChipLabel('', '', day)).toBe('')
    expect(rangeChipLabel('1', '2', day)).toBe('g1 – g2')
    expect(rangeChipLabel('1', '', day)).toBe('g1 –')
    expect(rangeChipLabel('', '2', day)).toBe('– g2')
  })

  it('clears the keys and the page number from the address, keeping the rest', () => {
    expect(queryWithout({ q: 'a', status: 'A', providerId: 'p', page: '3' }, ['q', 'status'])).toEqual({ providerId: 'p' })
    expect(clearTarget('/admin/courses', { q: 'a', page: '2' }, ['q'])).toEqual({ path: '/admin/courses', query: {} })
  })
})

describe('ActiveChips', () => {
  it('shows nothing without chips', () => {
    expect(mount(ActiveChips, { props: { chips: [] } }).find('[data-test=active-filters]').exists()).toBe(false)
  })

  it('removes one chip or clears all, with accessible names', async () => {
    const w = mount(ActiveChips, { props: { chips: [{ key: 'status', label: 'Durum: Yayında' }] } })
    expect(w.get('[data-test=chip-status]').attributes('aria-label')).toBe(t.filterUi.remove('Durum: Yayında'))
    await w.get('[data-test=chip-status]').trigger('click')
    await w.get('[data-test=clear-filters]').trigger('click')
    expect(w.emitted('remove')).toEqual([['status']])
    expect(w.emitted('clear')).toHaveLength(1)
    expect(w.get('[data-test=clear-filters]').text()).toBe(t.filterUi.clear)
  })
})

describe('FilterSelect and FilterFields', () => {
  it('shows the current choice on the closed line and emits the new value', async () => {
    const w = mount(FilterSelect, { props: { name: 'Durum', value: 'B', options: field().options, allLabel: 'Tümü', id: 's1' }, attrs: { 'data-test': 'sel' } })
    expect(w.get('.fg-value').text()).toBe('Taslak')
    expect(w.get('.fg-value').classes()).toContain('set')
    expect(w.findAll('option').map((o) => o.text())).toEqual(['Tümü', 'Yayında', 'Taslak'])
    await w.get('[data-test=sel]').setValue('A')
    expect(w.emitted('change')).toEqual([['A']])
  })

  it('says "Fark etmez" when nothing is chosen', () => {
    const w = mount(FilterSelect, { props: { name: 'Durum', value: '', options: field().options, allLabel: 'Tümü' } })
    expect(w.get('.fg-value').text()).toBe(t.filterUi.any)
    expect(w.attributes('open')).toBeUndefined()
  })

  it('draws one group per field and calls the field setter', async () => {
    const set = vi.fn()
    const w = mount(FilterFields, { props: { fields: [field({ set }), field({ key: 'type', id: 'f-type', name: 'Tür', test: 'filter-type' })] } })
    expect(w.findAll('details.fgroup')).toHaveLength(2)
    await w.get('[data-test=filter-status]').setValue('B')
    expect(set).toHaveBeenCalledWith('B')
  })
})

describe('MoreFilters', () => {
  it('starts closed, opens with the toggle, and starts open when a filter is set', async () => {
    const closed = mount(MoreFilters, { props: { id: 'm1' }, slots: { default: '<p class="in">x</p>' } })
    expect(closed.get('#m1').attributes('style')).toContain('display: none')
    await closed.get('[data-test=more-toggle]').trigger('click')
    expect(closed.get('[data-test=more-toggle]').attributes('aria-expanded')).toBe('true')
    expect(closed.get('#m1').attributes('style') ?? '').not.toContain('display: none')
    const open = mount(MoreFilters, { props: { id: 'm2', active: true }, slots: { default: '<p>x</p>' } })
    expect(open.get('#m2').attributes('style') ?? '').not.toContain('display: none')
  })
})
