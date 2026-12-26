import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import TimeField from '@/components/ui/TimeField.vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { providerApi } from '@/api/providers'
import type { Provider, WorkingHours } from '@/api/types'
import { currentProvider } from '@/panel/currentProvider'
import { setLang, t } from '@/i18n'
import ProviderInfoView from './ProviderInfoView.vue'

vi.mock('@/api/providers', () => ({ providerApi: { get: vi.fn(), update: vi.fn(), uploadLogo: vi.fn(), deleteLogo: vi.fn() } }))

setLang('tr')

const NAMES = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'] as const
function hours(spec: string[], holidaysClosed = true): WorkingHours {
  return {
    days: NAMES.map((day, i) => {
      const s = spec[i] ?? ''
      if (!s) return { day, open: false, opensAt: null, closesAt: null }
      const [opensAt, closesAt] = s.split('-')
      return { day, open: true, opensAt: opensAt!, closesAt: closesAt! }
    }),
    publicHolidaysClosed: holidaysClosed,
  }
}
const WEEKDAYS_8_17 = hours(['08:00-17:00', '08:00-17:00', '08:00-17:00', '08:00-17:00', '08:00-17:00'])

function provider(over: Partial<Provider> = {}): Provider {
  return {
    id: 'p1', version: 4, active: true, monthlySummaryEmail: true, providerType: 'CLUB', name: 'Demo Voleybol Kulübü',
    description: null, phone: null, email: 'info@ornek.com', website: null, socialLinks: {}, workingHours: null,
    workingHoursText: null, ageMin: null, ageMax: null, activitiesText: null, activeAthleteCount: null,
    worksWithDisabilities: null, disabilityApproach: null, disabilityTypes: [], disabilityOtherText: null,
    staffExperienceText: null, disabilityNotes: null, keyPeople: [], planCode: 'DEFAULT', logo: null, myRole: 'OWNER',
    completeness: { complete: true, missing: [] }, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z', ...over,
  }
}

async function mountView(p: Provider) {
  currentProvider.state.providers = [{ id: 'p1', name: 'Demo', myRole: 'OWNER' }]
  currentProvider.state.selectedId = 'p1'
  vi.mocked(providerApi.get).mockResolvedValue(p)
  vi.mocked(providerApi.update).mockImplementation(async (_id, body) => ({ ...p, version: p.version + 1, workingHours: body.workingHours ?? p.workingHours }))
  const page = { template: '<div />' }
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/panel/provider', component: page }, { path: '/panel/provider/locations', component: page }] })
  await router.push('/panel/provider')
  await router.isReady()
  const w = mount(ProviderInfoView, { global: { plugins: [router] } })
  await flushPromises()
  return w
}

const sent = () => vi.mocked(providerApi.update).mock.calls[0]![1]
async function save(w: Awaited<ReturnType<typeof mountView>>) {
  await w.find('#provider-form').trigger('submit')
  await flushPromises()
}
const button = (w: Awaited<ReturnType<typeof mountView>>, text: string) => w.findAll('button').find((b) => b.text() === text)
const radio = (w: Awaited<ReturnType<typeof mountView>>, label: string) =>
  w.findAll('label').find((l) => l.text() === label)!.find<HTMLInputElement>('input')
/** The time pickers inside a wrapper, shaped like the inputs they replaced: element.value, setValue, attributes. */
type Holder = { findAllComponents: VueWrapper['findAllComponents'] }
const timeIn = (w: Holder) =>
  w.findAllComponents(TimeField).map((tf) => ({
    element: { value: tf.props('modelValue') as string },
    setValue: async (v: string) => {
      tf.vm.$emit('update:modelValue', v)
      await nextTick()
    },
    attributes: (name?: string) => (name ? tf.find('button.picker').attributes(name) : tf.find('button.picker').attributes()),
  }))
const timeInputs = (w: Awaited<ReturnType<typeof mountView>>) => timeIn(w as unknown as Holder)

beforeEach(() => vi.clearAllMocks())

describe('Çalışma saatleri on the kurum page: no hours yet', () => {
  it('says so and offers one button; no picker is open', async () => {
    const w = await mountView(provider())
    expect(w.find('fieldset.hours').text()).toContain(t.provider.hours.none)
    expect(button(w, t.provider.hours.add)).toBeTruthy()
    expect(w.findAll('input[type=radio]')).toHaveLength(0)
    expect(timeInputs(w)).toHaveLength(0)
  })

  it('the PUT leaves workingHours out until the picker is opened', async () => {
    const w = await mountView(provider())
    await save(w)
    expect(providerApi.update).toHaveBeenCalledTimes(1)
    expect('workingHours' in sent()).toBe(false)
    expect(sent().version).toBe(4)
  })

  it('"Çalışma saatlerini ekle" opens Hafta içi 09:00–18:00 with the holiday tick on, and the PUT sends all seven days', async () => {
    const w = await mountView(provider())
    await button(w, t.provider.hours.add)!.trigger('click')
    expect(radio(w, t.provider.hours.modes.WEEKDAYS!).element.checked).toBe(true)
    expect(timeInputs(w).map((i) => i.element.value)).toEqual(['09:00', '18:00'])
    expect(w.findAll<HTMLInputElement>('input[type=checkbox]').some((c) => (c.element.checked && c.element.closest('label')?.textContent?.includes(t.provider.hours.holidays)))).toBe(true)
    await save(w)
    expect(sent().workingHours).toEqual(hours(['09:00-18:00', '09:00-18:00', '09:00-18:00', '09:00-18:00', '09:00-18:00']))
  })

  it('before the first save the person can back out, and the PUT is again without hours', async () => {
    const w = await mountView(provider())
    await button(w, t.provider.hours.add)!.trigger('click')
    await button(w, t.provider.hours.cancel)!.trigger('click')
    expect(w.find('fieldset.hours').text()).toContain(t.provider.hours.none)
    await save(w)
    expect('workingHours' in sent()).toBe(false)
  })
})

describe('Çalışma saatleri on the kurum page: hours already set', () => {
  it('shows the stored mode and times, how it reads, and has no "clear" or "cancel" button', async () => {
    const w = await mountView(provider({ workingHours: WEEKDAYS_8_17 }))
    expect(radio(w, t.provider.hours.modes.WEEKDAYS!).element.checked).toBe(true)
    expect(timeInputs(w).map((i) => i.element.value)).toEqual(['08:00', '17:00'])
    expect(w.text()).toContain('Hafta içi 08:00–17:00')
    expect(w.text()).toContain('Hafta sonu kapalı')
    expect(w.find('fieldset.hours').text()).not.toContain(t.provider.hours.cancel)
    expect(button(w, t.provider.hours.add)).toBeUndefined()
    expect(w.find('fieldset.hours').text()).not.toContain(t.provider.hours.none)
  })

  it('saved unchanged, the PUT carries the same hours and the version it read', async () => {
    const w = await mountView(provider({ workingHours: WEEKDAYS_8_17, workingHoursText: 'Arife günleri 13:00’e kadar' }))
    await save(w)
    expect(sent().workingHours).toEqual(WEEKDAYS_8_17)
    expect(sent().workingHoursText).toBe('Arife günleri 13:00’e kadar')
    expect(sent().version).toBe(4)
  })

  it('a changed time and the holiday tick go into the PUT, and the next save uses the new version', async () => {
    const w = await mountView(provider({ workingHours: WEEKDAYS_8_17 }))
    await timeInputs(w)[1]!.setValue('18:30')
    const holiday = w.findAll('input[type=checkbox]').find((c) => c.element.closest('label')?.textContent?.includes(t.provider.hours.holidays))!
    await holiday.setValue(false)
    await save(w)
    expect(sent().workingHours?.days[0]).toEqual({ day: 'MONDAY', open: true, opensAt: '08:00', closesAt: '18:30' })
    expect(sent().workingHours?.publicHolidaysClosed).toBe(false)
    expect(w.text()).toContain(t.provider.info.saved)
    await save(w)
    expect(vi.mocked(providerApi.update).mock.calls[1]![1].version).toBe(5)
  })

  it('shows Hafta sonu and Her gün as their own modes, Özel seçim for the rest', async () => {
    const weekend = await mountView(provider({ workingHours: hours(['', '', '', '', '', '10:00-14:00', '10:00-14:00']) }))
    expect(radio(weekend, t.provider.hours.modes.WEEKEND!).element.checked).toBe(true)
    const every = await mountView(provider({ workingHours: hours(Array(7).fill('12:00-18:00')) }))
    expect(radio(every, t.provider.hours.modes.EVERY_DAY!).element.checked).toBe(true)
    const odd = await mountView(provider({ workingHours: hours(['10:00-16:00', '10:00-16:00', '12:00-18:00', '12:00-18:00', '12:00-18:00', '08:00-12:00', '']) }))
    expect(radio(odd, t.provider.hours.modes.CUSTOM!).element.checked).toBe(true)
    expect(timeInputs(odd)).toHaveLength(12) // six open days, two times each
    expect(odd.text()).toContain('Pzt–Sal 10:00–16:00')
    expect(odd.text()).toContain('Pazar kapalı')
  })
})

describe('switching modes', () => {
  it('Hafta içi to Özel seçim keeps the values: seven rows, Monday to Friday open', async () => {
    const w = await mountView(provider({ workingHours: WEEKDAYS_8_17 }))
    await radio(w, t.provider.hours.modes.CUSTOM!).setValue(true)
    expect(timeInputs(w)).toHaveLength(10)
    expect(timeInputs(w)[0]!.element.value).toBe('08:00')
    expect(w.findAll('.day')).toHaveLength(7)
    await save(w)
    expect(sent().workingHours).toEqual(WEEKDAYS_8_17)
  })

  it('in Özel seçim a day is ticked open with its own times, and unticked shows "Kapalı"', async () => {
    const w = await mountView(provider({ workingHours: WEEKDAYS_8_17 }))
    await radio(w, t.provider.hours.modes.CUSTOM!).setValue(true)
    const rows = w.findAll('.day')
    const saturday = rows[5]!
    expect(saturday.text()).toContain(t.provider.hours.closed)
    await saturday.find('input[type=checkbox]').setValue(true)
    const [opens, closes] = timeIn(saturday as unknown as Holder)
    await opens!.setValue('08:00')
    await closes!.setValue('12:00')
    await rows[0]!.find('input[type=checkbox]').setValue(false)
    expect(rows[0]!.text()).toContain(t.provider.hours.closed)
    await save(w)
    const days = sent().workingHours!.days
    expect(days[5]).toEqual({ day: 'SATURDAY', open: true, opensAt: '08:00', closesAt: '12:00' })
    expect(days[0]).toEqual({ day: 'MONDAY', open: false, opensAt: null, closesAt: null })
  })

  it('Özel seçim back to a shortcut uses the first open day', async () => {
    const w = await mountView(provider({ workingHours: hours(['', '10:00-16:00', '12:00-18:00', '12:00-18:00', '12:00-18:00', '08:00-12:00', '']) }))
    expect(radio(w, t.provider.hours.modes.CUSTOM!).element.checked).toBe(true)
    await radio(w, t.provider.hours.modes.EVERY_DAY!).setValue(true)
    expect(timeInputs(w).map((i) => i.element.value)).toEqual(['10:00', '16:00'])
    await save(w)
    expect(sent().workingHours?.days.every((d) => d.open && d.opensAt === '10:00' && d.closesAt === '16:00')).toBe(true)
  })

  it('every day closed in Özel seçim is accepted and sent', async () => {
    const w = await mountView(provider({ workingHours: hours([]) }))
    await save(w)
    expect(sent().workingHours?.days.every((d) => !d.open)).toBe(true)
  })

  it('the radio group is a fieldset with a legend, and each time input has a label', async () => {
    const w = await mountView(provider({ workingHours: hours(['10:00-16:00', '', '', '', '', '', '']) }))
    expect(w.find('fieldset.hours > legend').text()).toBe(t.provider.info.workingHours)
    expect(w.find('fieldset.modes > legend').text()).toBe(t.provider.hours.days)
    for (const i of timeInputs(w)) {
      const id = i.attributes('id')!
      expect(w.find(`label[for="${id}"]`).exists()).toBe(true)
    }
  })
})

describe('errors', () => {
  it('a closing time before the opening time stops the save and sits under the field', async () => {
    const w = await mountView(provider({ workingHours: WEEKDAYS_8_17 }))
    await timeInputs(w)[1]!.setValue('07:00')
    await save(w)
    expect(providerApi.update).not.toHaveBeenCalled()
    expect(w.text()).toContain(t.provider.hours.v.order)
    expect(timeInputs(w)[1]!.attributes('aria-invalid')).toBe('true')
    expect(timeInputs(w)[1]!.attributes('aria-describedby')).toBeTruthy()
  })

  it('in Özel seçim the message sits under the row of that day only', async () => {
    const w = await mountView(provider({ workingHours: hours(['10:00-16:00', '10:00-16:00', '', '', '', '', '']) }))
    const rows = w.findAll('.day')
    await timeIn(rows[1] as unknown as Holder)[1]!.setValue('09:00')
    await save(w)
    expect(providerApi.update).not.toHaveBeenCalled()
    expect(rows[1]!.text()).toContain(t.provider.hours.v.order)
    expect(rows[0]!.text()).not.toContain(t.provider.hours.v.order)
  })

  it('a missing time is asked for', async () => {
    const w = await mountView(provider({ workingHours: WEEKDAYS_8_17 }))
    await timeInputs(w)[0]!.setValue('')
    await save(w)
    expect(w.text()).toContain(t.provider.hours.v.timesRequired)
  })

  it('WORKING_HOURS_INVALID from the API shows our own text next to the picker', async () => {
    const w = await mountView(provider({ workingHours: WEEKDAYS_8_17 }))
    vi.mocked(providerApi.update).mockRejectedValueOnce(new ApiError(400, 'WORKING_HOURS_INVALID', 'workingHours.days[2].closesAt must be later than opensAt.'))
    await save(w)
    const picker = w.find('fieldset.hours')
    expect(picker.text()).toContain(t.errors.byCode.WORKING_HOURS_INVALID)
    expect(picker.attributes('aria-invalid')).toBe('true')
    expect(w.text()).not.toContain('workingHours.days[2]')
  })

  it('the note keeps its own 300 character limit', async () => {
    const w = await mountView(provider({ workingHours: WEEKDAYS_8_17 }))
    const note = w.findAll('input[type=text]').find((i) => i.attributes('maxlength') === '300')
    expect(note).toBeTruthy()
    expect(w.text()).toContain(t.provider.info.workingHoursNote)
  })
})

describe('the logo and the side menu', () => {
  const logo = { id: 'img1', width: 100, height: 100, urls: { small: '/s.png', medium: '/m.png', large: '/l.png' } }

  it('a new logo is shown in the side menu at once, and removing it clears it there', async () => {
    const w = await mountView(provider())
    vi.mocked(providerApi.uploadLogo).mockResolvedValue(logo)
    const input = w.find<HTMLInputElement>('input[type=file]')
    const file = new File([new Uint8Array(10)], 'logo.png', { type: 'image/png' })
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await flushPromises()
    expect(providerApi.uploadLogo).toHaveBeenCalledWith('p1', file)
    expect(currentProvider.state.providers[0]!.logo).toEqual(logo)

    vi.mocked(providerApi.deleteLogo).mockResolvedValue(undefined as never)
    await button(w, `${t.provider.info.imageRemove}`)?.trigger('click')
    await flushPromises()
    expect(providerApi.deleteLogo).toHaveBeenCalledWith('p1')
    expect(currentProvider.state.providers[0]!.logo).toBeNull()
  })
})

describe('Kurum bilgileri: what the review took out or moved', () => {
  it('has one Kaydet (at the bottom); the public page link is on the title row', async () => {
    const w = await mountView(provider())
    expect(w.findAll('button').filter((b) => b.text() === t.provider.save)).toHaveLength(1)
    expect(w.find('header.page-head button').exists()).toBe(false)
    const link = w.get('header.page-head [data-test="public-page"]')
    expect(link.text()).toBe(t.provider.info.publicPage)
    expect(link.attributes('href')).toBe('/providers/p1')
    expect(link.attributes('target')).toBe('_blank')
  })

  it('has no Kurum sub-title, no image note, no "Diğer bağlantı" field and no camera note', async () => {
    const w = await mountView(provider())
    expect(w.find('#sec-basics').exists()).toBe(false)
    expect(w.text()).not.toContain('Görseller seçer seçmez')
    expect(w.text()).not.toContain('Diğer bağlantı')
    expect(w.text()).not.toContain('kamera')
    expect(w.text()).toContain(t.provider.info.contactPublic)
    expect(t.provider.info.contactPublic).toContain('En az biri zorunludur.')
  })

  it('keeps an existing "other" social link as it was when saving', async () => {
    const w = await mountView(provider({ socialLinks: { other: 'https://ornek.com/biz' } }))
    await save(w)
    expect(sent().socialLinks).toEqual({ other: 'https://ornek.com/biz' })
  })

  it('has one age-range title with the (optional) in it, plain Minimum / Maksimum labels and a dash between the boxes', async () => {
    const w = await mountView(provider())
    const group = w.get('fieldset.age-range')
    expect(group.get('legend').text()).toBe(t.provider.info.ageRange)
    expect(t.provider.info.ageRange).toBe('Yaş aralığı (isteğe bağlı)')
    const labels = group.findAll('label').map((l) => l.text())
    expect(labels).toEqual(['Minimum yaş', 'Maksimum yaş'])
    expect(group.get('.age-dash').text()).toBe('–')
  })

  it('writes the image hint once, in the Görseller heading, not under each picture', async () => {
    const w = await mountView(provider())
    expect(w.get('#sec-images').text()).toBe('Görseller (JPEG veya PNG, en çok 10 MB)')
    expect(w.text().match(/en çok 10 MB/g)).toHaveLength(1)
  })

  it('names the working-hours box "Önizleme"', () => {
    expect(t.provider.hours.preview).toBe('Önizleme')
  })

  it('shows the hours preview heading outside its box', async () => {
    const w = await mountView(provider({ workingHours: WEEKDAYS_8_17 }))
    const label = w.get('.preview-label')
    expect(label.text()).toBe(t.provider.hours.preview)
    expect(label.element.closest('.preview')).toBeNull()
  })
})
