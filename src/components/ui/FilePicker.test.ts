import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import FilePicker from './FilePicker.vue'
import { setLang, t } from '@/i18n'

setLang('tr')

describe('FilePicker', () => {
  it('shows a "Dosya seç" button with the upload icon and "Dosya seçilmedi" before a file is chosen', () => {
    const w = mount(FilePicker, { props: { accept: '.xlsx' }, attrs: { 'data-test': 'file', id: 'f1' } })
    expect(w.find('label').text()).toContain(t.ui.chooseFile)
    expect(w.find('label svg').exists()).toBe(true)
    expect(w.find('[data-test=file-name]').text()).toBe(t.ui.noFileChosen)
    const input = w.find('input')
    expect(input.attributes('type')).toBe('file')
    expect(input.attributes('id')).toBe('f1')
    expect(input.attributes('data-test')).toBe('file')
    expect(input.classes()).toContain('visually-hidden')
  })

  it('shows the name of the chosen file and passes the change event on', async () => {
    const w = mount(FilePicker, { props: { fileName: 'malzeme.xlsx' } })
    expect(w.find('[data-test=file-name]').text()).toBe('malzeme.xlsx')
    await w.find('input').trigger('change')
    expect(w.emitted('change')).toHaveLength(1)
  })
})
