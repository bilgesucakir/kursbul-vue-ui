import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, nextTick, ref } from 'vue'
import FilterGroup from './FilterGroup.vue'
import { stackLabels, vStack } from './stack'
import { t } from '@/i18n'

describe('v-stack (pattern "Table / list": rows become cards on phones)', () => {
  const html = `<table><thead><tr><th>Ad</th><th>Yaş</th><th></th></tr></thead><tbody><tr><td>Ayşe</td><td>12</td><td>x</td></tr><tr><td>Can</td><td>9</td><td>y</td></tr></tbody></table>`

  it('adds the class and copies each header into its cells as data-label (an empty header gives an empty label)', () => {
    document.body.innerHTML = html
    const table = document.querySelector('table')!
    stackLabels(table)
    expect(table.classList.contains('stack')).toBe(true)
    const labels = [...table.querySelectorAll('tbody tr')].map((r) => [...r.children].map((c) => c.getAttribute('data-label')))
    expect(labels).toEqual([['Ad', 'Yaş', ''], ['Ad', 'Yaş', '']])
  })

  it('as a directive in a template it labels the rows and keeps them labelled when rows are added', async () => {
    const rows = ref(['Ayşe'])
    const Table = defineComponent({
      directives: { stack: vStack },
      setup: () => ({ rows }),
      template: '<table v-stack class="rows"><thead><tr><th>Ad</th><th>Yaş</th></tr></thead><tbody><tr v-for="r in rows" :key="r"><td>{{ r }}</td><td>1</td></tr></tbody></table>',
    })
    const w = mount(Table)
    expect(w.findAll('td[data-label="Yaş"]')).toHaveLength(1)
    rows.value.push('Can')
    await nextTick()
    expect(w.findAll('td[data-label="Ad"]')).toHaveLength(2)
  })
})

describe('FilterGroup (pattern "Filter group")', () => {
  it('is a closed details with the name and the current choice; "Fark etmez" when nothing is chosen', () => {
    const w = mount(FilterGroup, { props: { name: 'Kurs türü' }, slots: { default: '<p>içerik</p>' } })
    expect(w.element.tagName).toBe('DETAILS')
    expect(w.attributes('open')).toBeUndefined()
    expect(w.get('.fg-name').text()).toBe('Kurs türü')
    expect(w.get('.fg-value').text()).toBe(t.filterUi.any)
    expect(w.get('.fg-value').classes()).not.toContain('set')
    expect(w.get('.fg-body').text()).toBe('içerik')
  })

  it('shows the choice, marked as set, and can start open', () => {
    const w = mount(FilterGroup, { props: { name: 'Kurs türü', value: 'Spor, Müzik', open: true } })
    expect(w.get('.fg-value').text()).toBe('Spor, Müzik')
    expect(w.get('.fg-value').classes()).toContain('set')
    expect(w.attributes('open')).toBeDefined()
  })
})
