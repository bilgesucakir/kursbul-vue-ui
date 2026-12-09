import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import DateField from './DateField.vue'
import DateRangeField from './DateRangeField.vue'
import TimeField from './TimeField.vue'
import { addDays, addMonths, formatShortDay, monthWeeks, parseIso, quickRange } from './calendar'
import { setLang, t } from '@/i18n'

setLang('tr')

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function mountIt(component: unknown, props: Record<string, unknown>): VueWrapper {
  // The picker components share the same shape for these tests; the cast keeps the helper generic.
  wrapper = mount(component as never, { props: props as never, attachTo: document.body }) as VueWrapper
  return wrapper
}
const day = (w: VueWrapper, iso: string) => w.find(`button[data-iso="${iso}"]`)

describe('calendar helpers', () => {
  it('reads only real days', () => {
    expect(parseIso('2026-12-09')).not.toBeNull()
    expect(parseIso('2026-02-31')).toBeNull()
    expect(parseIso('')).toBeNull()
  })

  it('adds days and months and keeps the day inside the month', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28')
    expect(addMonths('2027-01-15', -1)).toBe('2026-12-15')
  })

  it('starts the week on Monday', () => {
    // 1 December 2026 is a Tuesday: one empty cell before it.
    const first = monthWeeks(2026, 11)[0]!
    expect(first[0]).toBeNull()
    expect(first[1]?.iso).toBe('2026-12-01')
  })

  it('builds the quick ranges', () => {
    expect(quickRange('thisMonth', '2026-12-09')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
    expect(quickRange('lastMonth', '2026-01-10')).toEqual({ from: '2025-12-01', to: '2025-12-31' })
    expect(quickRange('thisYear', '2026-12-09')).toEqual({ from: '2026-01-01', to: '2026-12-31' })
    expect(formatShortDay('2026-12-09')).toContain('2026')
  })
})

describe('DateField', () => {
  it('shows the placeholder, then the long date', async () => {
    const w = mountIt(DateField, { modelValue: '' })
    expect(w.find('button.picker').text()).toBe(t.picker.chooseDate)
    await w.setProps({ modelValue: '2026-12-06' })
    expect(w.find('button.picker').text()).toBe('6 Aralık 2026')
  })

  it('opens a labelled dialog with a month grid and week starting Monday', async () => {
    const w = mountIt(DateField, { modelValue: '2026-12-06', id: 'd1' })
    expect(w.find('button.picker').attributes('id')).toBe('d1')
    await w.find('button.picker').trigger('click')
    const dialog = w.find('[role="dialog"]')
    expect(dialog.exists()).toBe(true)
    expect(dialog.attributes('aria-label')).toBeTruthy()
    expect(w.find('[role="grid"]').exists()).toBe(true)
    expect(w.findAll('[role="columnheader"]').map((e) => e.text())).toEqual(['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'])
    expect(day(w, '2026-12-06').attributes('aria-selected')).toBe('true')
    expect(day(w, '2026-12-07').attributes('aria-selected')).toBe('false')
    expect(w.find('strong').text()).toBe('Aralık 2026')
  })

  it('picks a day, closes, and emits the new value', async () => {
    const w = mountIt(DateField, { modelValue: '' })
    await w.find('button.picker').trigger('click')
    await w.find('button.day:not(:disabled)').trigger('click')
    expect(w.emitted('update:modelValue')?.[0]?.[0]).toMatch(/^\d{4}-\d{2}-01$/)
    expect(w.find('[role="dialog"]').exists()).toBe(false)
  })

  it('disables days outside min and max', async () => {
    const w = mountIt(DateField, { modelValue: '2026-12-10', min: '2026-12-05', max: '2026-12-20' })
    await w.find('button.picker').trigger('click')
    expect(day(w, '2026-12-04').attributes('disabled')).toBeDefined()
    expect(day(w, '2026-12-05').attributes('disabled')).toBeUndefined()
    expect(day(w, '2026-12-21').attributes('disabled')).toBeDefined()
  })

  it('moves with the arrow keys and PageDown, and picks with Enter via click', async () => {
    const w = mountIt(DateField, { modelValue: '2026-12-10' })
    await w.find('button.picker').trigger('click')
    await w.find('[role="grid"]').trigger('keydown', { key: 'ArrowRight' })
    expect(day(w, '2026-12-11').attributes('tabindex')).toBe('0')
    await w.find('[role="grid"]').trigger('keydown', { key: 'ArrowDown' })
    expect(day(w, '2026-12-18').attributes('tabindex')).toBe('0')
    await w.find('[role="grid"]').trigger('keydown', { key: 'PageDown' })
    expect(w.find('strong').text()).toBe('Ocak 2027')
  })

  it('closes with Escape and gives focus back to the button', async () => {
    const w = mountIt(DateField, { modelValue: '2026-12-10' })
    await w.find('button.picker').trigger('click')
    await w.find('[role="dialog"]').trigger('keydown', { key: 'Escape' })
    expect(w.find('[role="dialog"]').exists()).toBe(false)
    await w.vm.$nextTick()
    expect(document.activeElement).toBe(w.find('button.picker').element)
  })

  it('closes on a press outside', async () => {
    const w = mountIt(DateField, { modelValue: '' })
    await w.find('button.picker').trigger('click')
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await w.vm.$nextTick()
    expect(w.find('[role="dialog"]').exists()).toBe(false)
  })

  it('marks the button invalid', () => {
    const w = mountIt(DateField, { modelValue: '', invalid: true })
    expect(w.find('button.picker').attributes('aria-invalid')).toBe('true')
  })
})

describe('DateRangeField', () => {
  it('sets the start on the first click and the end on the second', async () => {
    const w = mountIt(DateRangeField, { modelValue: { from: '', to: '' } })
    await w.find('button.picker').trigger('click')
    // No month is open yet: it starts on today's month, so click two days of it.
    const days = w.findAll('button.day')
    await days[2]!.trigger('click')
    expect(w.emitted('update:modelValue')).toBeUndefined()
    await days[9]!.trigger('click')
    const out = w.emitted('update:modelValue')?.[0]?.[0] as { from: string; to: string }
    expect(out.from < out.to).toBe(true)
    expect(w.find('[role="dialog"]').exists()).toBe(false)
  })

  it('swaps the days when the second click is earlier', async () => {
    const w = mountIt(DateRangeField, { modelValue: { from: '', to: '' } })
    await w.find('button.picker').trigger('click')
    const days = w.findAll('button.day')
    await days[9]!.trigger('click')
    await days[2]!.trigger('click')
    const out = w.emitted('update:modelValue')?.[0]?.[0] as { from: string; to: string }
    expect(out.from).toBe(days[2]!.attributes('data-iso'))
    expect(out.to).toBe(days[9]!.attributes('data-iso'))
  })

  it('tints the days between and fills the ends', async () => {
    const w = mountIt(DateRangeField, { modelValue: { from: '2026-12-02', to: '2026-12-05' } })
    expect(w.find('button.picker').text()).toContain('–')
    await w.find('button.picker').trigger('click')
    expect(day(w, '2026-12-02').classes()).toContain('edge')
    expect(day(w, '2026-12-03').classes()).toContain('in')
    expect(day(w, '2026-12-05').classes()).toContain('edge')
    expect(day(w, '2026-12-06').classes()).not.toContain('in')
  })

  it('has the three quick chips', async () => {
    const w = mountIt(DateRangeField, { modelValue: { from: '', to: '' } })
    await w.find('button.picker').trigger('click')
    const chips = w.findAll('.quick .chip')
    expect(chips.map((c) => c.text())).toEqual([t.picker.thisMonth, t.picker.lastMonth, t.picker.thisYear])
    await chips[2]!.trigger('click')
    const out = w.emitted('update:modelValue')?.[0]?.[0] as { from: string; to: string }
    expect(out.from.endsWith('-01-01')).toBe(true)
    expect(out.to.endsWith('-12-31')).toBe(true)
  })

  it('shows English chips in English', async () => {
    setLang('en')
    const w = mountIt(DateRangeField, { modelValue: { from: '', to: '' } })
    await w.find('button.picker').trigger('click')
    expect(w.findAll('.quick .chip').map((c) => c.text())).toEqual(['This month', 'Last month', 'This year'])
    expect(w.findAll('[role="columnheader"]').map((e) => e.text())[0]).toBe('Mo')
    setLang('tr')
  })
})

describe('TimeField', () => {
  it('lists half-hours from 06:00 to 23:30 and marks the chosen one', async () => {
    const w = mountIt(TimeField, { modelValue: '16:30' })
    expect(w.find('button.picker').text()).toBe('16:30')
    await w.find('button.picker').trigger('click')
    const options = w.findAll('[role="option"]')
    expect(options[0]!.text()).toBe('06:00')
    expect(options.at(-1)!.text()).toBe('23:30')
    expect(options).toHaveLength(36)
    expect(w.find('[role="option"][aria-selected="true"]').text()).toBe('16:30')
  })

  it('honours min, max and step', async () => {
    const w = mountIt(TimeField, { modelValue: '', min: '09:00', max: '10:00', step: 15 })
    await w.find('button.picker').trigger('click')
    expect(w.findAll('[role="option"]').map((o) => o.text())).toEqual(['09:00', '09:15', '09:30', '09:45', '10:00'])
  })

  it('picks with a click and closes', async () => {
    const w = mountIt(TimeField, { modelValue: '' })
    await w.find('button.picker').trigger('click')
    await w.findAll('[role="option"]')[3]!.trigger('click')
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['07:30'])
    expect(w.find('[role="dialog"]').exists()).toBe(false)
  })

  it('moves with arrows and picks with Enter', async () => {
    const w = mountIt(TimeField, { modelValue: '09:00' })
    await w.find('button.picker').trigger('click')
    const list = w.find('[role="listbox"]')
    await list.trigger('keydown', { key: 'ArrowDown' })
    await list.trigger('keydown', { key: 'Enter' })
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['09:30'])
  })

  it('closes with Escape and returns focus', async () => {
    const w = mountIt(TimeField, { modelValue: '' })
    await w.find('button.picker').trigger('click')
    await w.find('[role="listbox"]').trigger('keydown', { key: 'Escape' })
    expect(w.find('[role="dialog"]').exists()).toBe(false)
    await w.vm.$nextTick()
    expect(document.activeElement).toBe(w.find('button.picker').element)
  })

  it('offers "Temizle" only when clearable', async () => {
    const plain = mountIt(TimeField, { modelValue: '10:00' })
    await plain.find('button.picker').trigger('click')
    expect(plain.find('.clear').exists()).toBe(false)
    plain.unmount()
    const w = mountIt(TimeField, { modelValue: '10:00', clearable: true })
    await w.find('button.picker').trigger('click')
    expect(w.find('.clear').text()).toBe(t.picker.clear)
    await w.find('.clear').trigger('click')
    expect(w.emitted('update:modelValue')?.[0]).toEqual([''])
  })

  it('keeps a value that is not on the list', async () => {
    const w = mountIt(TimeField, { modelValue: '09:15' })
    await w.find('button.picker').trigger('click')
    expect(w.findAll('[role="option"]').map((o) => o.text())).toContain('09:15')
  })
})
