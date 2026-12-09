import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ChoiceGroup from './ChoiceGroup.vue'

const short = [
  { value: 'a', label: 'Ekle' },
  { value: 'b', label: 'Atla' },
]

describe('ChoiceGroup', () => {
  it('shows short choices as chips and still reports the picked value', async () => {
    const w = mount(ChoiceGroup, { props: { legend: 'Seçim', options: short, modelValue: 'a' } })
    expect(w.findAll('label.chip')).toHaveLength(2)
    expect(w.findAll('label.option')).toHaveLength(0)
    expect(w.findAll<HTMLInputElement>('input[type=radio]').map((i) => i.element.checked)).toEqual([true, false])
    await w.findAll('input[type=radio]')[1]!.setValue(true)
    expect(w.emitted('update:modelValue')![0]).toEqual(['b'])
  })

  it('keeps radio rows when a choice needs a sentence', () => {
    const w = mount(ChoiceGroup, { props: { legend: 'Seçim', options: [{ value: 'a', label: 'Ekle', hint: 'Bir cümle.' }, short[1]!], modelValue: '' } })
    expect(w.findAll('label.option')).toHaveLength(2)
    expect(w.find('.hint').text()).toBe('Bir cümle.')
  })
})
