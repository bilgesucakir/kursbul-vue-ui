import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount } from '@vue/test-utils'
import FormField from './FormField.vue'
import StatusText from './StatusText.vue'
import EmptyState from './EmptyState.vue'
import { setLang, t } from '@/i18n'

setLang('tr')

function field(props: Record<string, unknown>) {
  return mount(FormField, {
    props: { label: 'Kurs adı', ...props },
    slots: {
      default: (s: { id: string; describedby?: string; invalid?: 'true' }) =>
        h('input', { id: s.id, 'aria-describedby': s.describedby, 'aria-invalid': s.invalid }),
    },
  })
}

describe('FormField', () => {
  it('ties the label to the field', () => {
    const w = field({})
    const id = w.find('input').attributes('id')
    expect(id).toBeTruthy()
    expect(w.find('label').attributes('for')).toBe(id)
  })

  it('marks optional fields in words', () => {
    expect(field({ optional: true }).find('label').text()).toContain(t.ui.optional)
  })

  it('announces the error: aria-invalid and aria-describedby point at the error text', () => {
    const w = field({ hint: 'En fazla 150 karakter.', error: 'Kurs adı gerekli.' })
    const input = w.find('input')
    expect(input.attributes('aria-invalid')).toBe('true')
    const ids = (input.attributes('aria-describedby') ?? '').split(' ')
    expect(ids).toHaveLength(2)
    const texts = ids.map((i) => w.find(`[id="${i}"]`).text())
    expect(texts).toEqual(['En fazla 150 karakter.', 'Kurs adı gerekli.'])
  })

  it('is not invalid without an error', () => {
    const input = field({}).find('input')
    expect(input.attributes('aria-invalid')).toBeUndefined()
    expect(input.attributes('aria-describedby')).toBeUndefined()
  })
})

describe('StatusText', () => {
  it('always shows the status as a word, not only a colour', () => {
    for (const kind of ['new', 'waiting', 'accepted', 'rejected'] as const) {
      const w = mount(StatusText, { props: { kind } })
      expect(w.text().trim()).toBe(t.status[kind])
      expect(w.find('svg').attributes('aria-hidden')).toBe('true')
    }
  })
})

describe('EmptyState', () => {
  it('shows its title, text and the one action', () => {
    const w = mount(EmptyState, {
      props: { title: 'Henüz konum eklemediniz', text: 'En az bir adres gerekiyor.' },
      slots: { default: () => h('a', { href: '/panel/locations' }, 'Konum ekle') },
    })
    expect(w.text()).toContain('Henüz konum eklemediniz')
    expect(w.text()).toContain('En az bir adres gerekiyor.')
    expect(w.find('a').text()).toBe('Konum ekle')
  })
})
