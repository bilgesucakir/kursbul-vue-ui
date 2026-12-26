import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import FormField from './FormField.vue'
import StatusText from './StatusText.vue'
import EmptyState from './EmptyState.vue'
import PageMessage from './PageMessage.vue'
import SwitchField from './SwitchField.vue'
import AppIcon from './AppIcon.vue'
import { transitIcon } from '@/components/map/transitIcon'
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
      expect(w.classes()).toContain('pill')
      expect(w.find('.dot').exists()).toBe(false) // never a tint and a dot
    }
  })

  it('maps kinds to the pill colours', () => {
    expect(mount(StatusText, { props: { kind: 'accepted' } }).classes()).toContain('ok')
    expect(mount(StatusText, { props: { kind: 'tryout' } }).classes()).toContain('warn')
    expect(mount(StatusText, { props: { kind: 'overdue' } }).classes()).toContain('bad')
    expect(mount(StatusText, { props: { kind: 'new' } }).classes()).toContain('info')
    const neutral = mount(StatusText, { props: { kind: 'draft' } }).classes()
    expect(neutral).not.toContain('ok')
    expect(neutral).not.toContain('bad')
  })
})

describe('StatusText colours by meaning', () => {
  it('shows every negative end in red', () => {
    for (const kind of ['rejected', 'notAccepted', 'withdrawn', 'left', 'removed', 'cancelled', 'courseGone'] as const) {
      expect(mount(StatusText, { props: { kind } }).classes(), kind).toContain('bad')
    }
  })
  it('shows the tryout wait as amber, acceptance as green and sent / waiting / in review as grey', () => {
    expect(mount(StatusText, { props: { kind: 'tryout' } }).classes()).toContain('warn')
    expect(mount(StatusText, { props: { kind: 'accepted' } }).classes()).toContain('ok')
    for (const kind of ['submitted', 'waiting', 'inReview'] as const) {
      const classes = mount(StatusText, { props: { kind } }).classes()
      for (const c of ['ok', 'warn', 'bad', 'info']) expect(classes, kind).not.toContain(c)
    }
  })
})

describe('PageMessage', () => {
  afterEach(() => vi.useRealTimers())

  it('has a close button with a name that hides the message', async () => {
    const w = mount(PageMessage, { props: { kind: 'error', message: 'Kaydedilemedi.' } })
    const close = w.find('[data-test="message-close"]')
    expect(close.attributes('aria-label')).toBe(t.ui.closeMessage)
    await close.trigger('click')
    expect(w.find('.alert').exists()).toBe(false)
    expect(w.emitted('close')).toHaveLength(1)
  })

  it('hides a success or info message after about five seconds, never an error or warning', async () => {
    vi.useFakeTimers()
    const ok = mount(PageMessage, { props: { kind: 'success', message: 'Kaydedildi.' } })
    const info = mount(PageMessage, { props: { kind: 'info', message: 'Bilgi.' } })
    const err = mount(PageMessage, { props: { kind: 'error', message: 'Hata.' } })
    const warn = mount(PageMessage, { props: { kind: 'warning', message: 'Dikkat.' } })
    await vi.advanceTimersByTimeAsync(4900)
    expect(ok.find('.alert').exists()).toBe(true)
    await vi.advanceTimersByTimeAsync(200)
    expect(ok.find('.alert').exists()).toBe(false)
    expect(info.find('.alert').exists()).toBe(false)
    expect(err.find('.alert').exists()).toBe(true)
    expect(warn.find('.alert').exists()).toBe(true)
  })

  it('keeps a sticky note on the page and shows a new text again after it was closed', async () => {
    vi.useFakeTimers()
    const note = mount(PageMessage, { props: { kind: 'info', message: 'Kurs arşivde.', sticky: true } })
    await vi.advanceTimersByTimeAsync(10000)
    expect(note.find('.alert').exists()).toBe(true)

    const w = mount(PageMessage, { props: { kind: 'error', message: 'Bir.' } })
    await w.find('[data-test="message-close"]').trigger('click')
    expect(w.find('.alert').exists()).toBe(false)
    await w.setProps({ message: 'İki.' })
    await nextTick()
    expect(w.find('.alert').text()).toBe('İki.')
  })
})

describe('FormField width', () => {
  it('defaults to the normal field width and maps the width prop to a class', () => {
    expect(field({}).find('.form-field').classes()).toContain('w-normal')
    expect(field({ width: 'date' }).find('.form-field').classes()).toContain('w-date')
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

describe('SwitchField', () => {
  it('is a switch button that says its state and asks the parent to toggle', async () => {
    const w = mount(SwitchField, { props: { checked: false, label: 'Hatırlatma' } })
    expect(w.attributes('role')).toBe('switch')
    expect(w.attributes('aria-checked')).toBe('false')
    expect(w.attributes('aria-label')).toBe('Hatırlatma')
    await w.trigger('click')
    expect(w.emitted('toggle')).toHaveLength(1)
    await w.setProps({ checked: true })
    expect(w.attributes('aria-checked')).toBe('true')
  })

  it('does nothing when disabled and prefers the visible title as its name', async () => {
    const w = mount(SwitchField, { props: { checked: true, disabled: true, labelledby: 'x' } })
    expect(w.attributes('aria-labelledby')).toBe('x')
    expect(w.attributes('aria-label')).toBeUndefined()
    await w.trigger('click')
    expect(w.emitted('toggle')).toBeUndefined()
  })
})

describe('transit stop icons', () => {
  it('draws one icon per mode, named by the mode word', () => {
    const modes = ['METRO', 'TRAM', 'BUS', 'TRAIN', 'FERRY', 'OTHER']
    const seen = new Set<string>()
    for (const m of modes) {
      const name = transitIcon(m)
      expect(name).toBe(`transit-${m.toLowerCase()}`)
      const w = mount(AppIcon, { props: { name, label: t.course.transitMode[m] } })
      expect(w.attributes('role')).toBe('img')
      expect(w.attributes('aria-label')).toBe(t.course.transitMode[m])
      expect(w.findAll('path').length).toBeGreaterThan(0)
      seen.add(w.html())
    }
    expect(seen.size).toBe(6)
    expect(transitIcon('SOMETHING_ELSE')).toBe('transit-other')
  })
})
