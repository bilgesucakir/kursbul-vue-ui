import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import ListTools from './ListTools.vue'
import type { FilterField } from './filterFields'
import { t } from '@/i18n'

const field = (over: Partial<FilterField> = {}): FilterField => ({
  key: 'type', id: 'f-type', name: 'Tür', value: '', test: 'type', options: [{ value: 'A', label: 'Evet' }], set: vi.fn(), ...over,
})
const search = { value: '', label: 'Ad', placeholder: 'Ada göre ara', button: 'Ara' }

describe('ListTools', () => {
  it('draws a select per filter, the sort in the same row and the search under it', () => {
    const w = mount(ListTools, { props: { id: 'x', fields: [field()], search }, slots: { sort: '<i data-test="s" />' } })
    expect(w.findAll('[data-test=type] option').map((o) => o.text())).toEqual([t.filterUi.all('Tür'), 'Evet'])
    expect(w.get('.list-filters').find('[data-test=s]').exists()).toBe(true)
    expect(w.find('.list-filters + form[role=search]').exists()).toBe(true)
  })

  it('shows "Filtreleri temizle" only while something is set, a view does not count', async () => {
    const w = mount(ListTools, { props: { id: 'x', fields: [field({ view: true, value: 'A' })], search } })
    const clear = () => w.find('[data-test=clear-filters]')
    expect(clear().exists()).toBe(false)
    expect(w.findAll('[data-test=type] option')).toHaveLength(1)
    await w.setProps({ search: { ...search, value: 'ay' } })
    expect(clear().exists()).toBe(true)
    await w.setProps({ search, fields: [field({ value: 'A', named: true })] })
    expect(w.findAll('[data-test=type] option')[1]!.text()).toBe('Tür: Evet')
    await clear().trigger('click')
    expect(w.emitted('clear')).toHaveLength(1)
  })

  it('a choice works at once', async () => {
    const f = field()
    const w = mount(ListTools, { props: { id: 'x', fields: [f] } })
    await w.get('[data-test=type]').setValue('A')
    expect(f.set).toHaveBeenCalledWith('A')
  })
})
