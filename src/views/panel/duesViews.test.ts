import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { courseApi } from '@/api/courses'
import { duesApi } from '@/api/dues'
import { providerApi } from '@/api/providers'
import StudentDues from '@/components/panel/student/StudentDues.vue'
import { setLang, t } from '@/i18n'
import { COURSE_EDITOR } from '@/panel/courseEditor'
import { currentProvider } from '@/panel/currentProvider'
import CourseDuesRecordTab from './course/CourseDuesRecordTab.vue'
import CourseDuesTab from './course/CourseDuesTab.vue'
import DuesView from './DuesView.vue'
import { picker } from './pickerTest'

vi.mock('@/api/providers', () => ({ providerApi: { membership: vi.fn() } }))
vi.mock('@/api/courses', () => ({ courseApi: { list: vi.fn() } }))
vi.mock('@/api/dues', () => ({
  duesApi: {
    course: vi.fn(), record: vi.fn(), bulk: vi.fn(), multiPeriod: vi.fn(), get: vi.fn(), correct: vi.fn(), cancel: vi.fn(), history: vi.fn(),
    totals: vi.fn(), status: vi.fn(), exportCourse: vi.fn(), exportAll: vi.fn(), reminder: vi.fn(), saveReminder: vi.fn(), removeReminder: vi.fn(),
  },
}))

setLang('tr')

// jsdom has no modal dialog: a minimal stand-in so ConfirmDialog can open
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
}

const page = { template: '<div />' }
const BASE = '/panel/courses/c1/dues'
/** Tuesday 8 December 2026, noon in Turkey. */
const NOW = new Date('2026-12-08T09:00:00Z')

function setProvider(role: 'OWNER' | 'STAFF' = 'OWNER') {
  currentProvider.state.providers = [{ id: 'p1', name: 'Demo', myRole: role }]
  currentProvider.state.selectedId = 'p1'
}
function plan(included: boolean, enforce = true) {
  vi.mocked(providerApi.membership).mockResolvedValue({ enforce, entitlements: [{ key: 'DUES', enabled: included, limit: null, used: null }] } as never)
}

const pageOf = <T>(items: T[], totalPages = 1) => ({ items, page: 0, size: 10, totalElements: items.length, totalPages })
const rec = (over: Record<string, unknown> = {}) => ({
  id: 'd1', courseId: 'c1', courseName: 'Voleybol', studentId: 's1', firstName: 'Ayşe', lastName: 'Yılmaz', version: 3, billingPeriod: 'MONTHLY',
  periodStart: '2026-12-01', periodEnd: '2026-12-31', periodLabel: null, amount: 1200, prefillAmount: 1200, differentAmountEntered: false,
  paidOn: '2026-12-03', note: null, status: 'RECORDED', cancelReason: null, cancelledAt: null, cancelledByName: null, recordedByName: 'Ece Hoca',
  updatedByName: 'Ece Hoca', createdAt: '2026-12-03T10:00:00Z', updatedAt: '2026-12-03T10:00:00Z', ...over,
})
const missing = (id: string, over: Record<string, unknown> = {}) => ({
  studentId: id, firstName: `Ad${id}`, lastName: 'Demir', passive: false, enrolmentId: `e${id}`, periodStart: '2026-12-01', periodEnd: '2026-12-31',
  prefillAmount: 1200, personalAmount: null, ...over,
})
const view = (over: Record<string, unknown> = {}) => ({
  courseId: 'c1', billingPeriod: 'MONTHLY', priceAmount: 1200, currency: 'TRY', reference: '2026-12-01',
  records: [
    rec(),
    rec({ id: 'd2', studentId: 's2', firstName: 'Can', lastName: 'Kaya', amount: 1500, differentAmountEntered: true, note: 'elden verdi' }),
    rec({ id: 'd3', studentId: 's3', firstName: 'Eda', lastName: 'Çelik', status: 'CANCELLED', cancelReason: 'yanlış kayıt', cancelledAt: '2026-12-04T10:00:00Z', cancelledByName: 'Ece Hoca' }),
  ],
  notRecorded: [missing('4'), missing('5', { personalAmount: 900, prefillAmount: 900 })],
  recordedCount: 2,
  recordedTotal: 2700,
  courseFree: false,
  reminder: { enabled: false, startDay: null, endDay: null },
  ...over,
})

async function mountTab(path: string, comp: object, courseOver: Record<string, unknown> = {}) {
  const editor = {
    course: ref({ id: 'c1', name: 'Voleybol', status: 'PUBLISHED', free: false, priceAmount: 1200, billingPeriod: 'MONTHLY', scheduleSlots: [], ...courseOver }),
  }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: BASE, component: page },
      { path: `${BASE}/:duesId`, component: page },
      { path: '/panel/courses/c1/schedule', component: page },
      { path: '/panel/courses/c1/members', component: page },
      { path: '/panel/students/:id', component: page },
      { path: '/panel/provider/membership', component: page },
    ],
  })
  await router.push(path)
  await router.isReady()
  const w = mount(comp, { global: { plugins: [router], provide: { [COURSE_EDITOR as symbol]: editor } }, attachTo: document.body })
  await flushPromises()
  return { w, router }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  document.body.innerHTML = ''
  setProvider('OWNER')
  plan(true)
  vi.mocked(duesApi.course).mockResolvedValue(view() as never)
})
afterEach(() => {
  vi.useRealTimers()
})

describe('the Aidat tab of a course', () => {
  it('reads the period of today, says it in words and totals the records that are not cancelled', async () => {
    const { w } = await mountTab(BASE, CourseDuesTab)
    expect(duesApi.course).toHaveBeenCalledWith('p1', 'c1', null)
    expect(w.find('[data-test=period-words]').text()).toBe('Aralık 2026')
    expect(w.find('[data-test=summary]').text()).toBe('2 öğrenci kayıtlı, toplam 2.700 TL')
    expect(w.text()).not.toContain('·')
  })

  it('shows recorded rows: Ödendi, amount, paid-on day, the different-amount mark, the note, cancelled ones in grey', async () => {
    const { w } = await mountTab(BASE, CourseDuesTab)
    const first = w.find('[data-test=record-d1]')
    expect(first.text()).toContain('Ayşe Yılmaz')
    expect(first.text()).toContain('Ödendi')
    expect(first.text()).toContain('1.200 TL')
    expect(first.text()).toContain('Ödeme tarihi 3 Aralık 2026')
    expect(first.find('[data-test=different]').exists()).toBe(false)
    expect(first.find('a').attributes('href')).toBe(`${BASE}/d1`)
    const diff = w.find('[data-test=record-d2]')
    expect(diff.find('[data-test=different]').text()).toBe('farklı tutar')
    expect(diff.text()).toContain('Not: elden verdi')
    const cancelled = w.find('[data-test=record-d3]')
    expect(cancelled.text()).toContain('İptal edildi')
    expect(cancelled.classes()).toContain('cancelled')
  })

  it('shows the students with no record as "Kaydı yok", with their price and the personal price marked', async () => {
    const { w } = await mountTab(BASE, CourseDuesTab)
    const a = w.find('[data-test=missing-4]')
    expect(a.text()).toContain('Kaydı yok')
    expect(a.text()).toContain('Ücret 1.200 TL')
    expect(w.find('[data-test=missing-5]').text()).toContain('Ücret 900 TL (kişisel ücret)')
  })

  it('"Yalnızca kaydı olmayanlar" hides the recorded ones', async () => {
    const { w } = await mountTab(BASE, CourseDuesTab)
    await w.find('[data-test=only-missing]').setValue(true)
    expect(w.find('[data-test=record-d1]').exists()).toBe(false)
    expect(w.find('[data-test=missing-4]').exists()).toBe(true)
  })

  it('keeps the period in the address and steps a month at a time', async () => {
    vi.mocked(duesApi.course).mockResolvedValue(view({ reference: '2026-11-01' }) as never)
    const { w, router } = await mountTab(`${BASE}?period=2026-11-01`, CourseDuesTab)
    expect(duesApi.course).toHaveBeenLastCalledWith('p1', 'c1', '2026-11-01')
    expect(w.find('[data-test=period-words]').text()).toBe('Kasım 2026')
    await w.find('[data-test=previous]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.period).toBe('2026-10-01')
    expect(duesApi.course).toHaveBeenLastCalledWith('p1', 'c1', '2026-10-01')
    await w.find('[data-test=next]').trigger('click')
    await flushPromises()
    await w.find('[data-test=next]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.period).toBe('2026-12-01')
  })

  it('has a month select that goes to the address', async () => {
    const { w, router } = await mountTab(BASE, CourseDuesTab)
    await w.find('[data-test=month]').setValue('3')
    await flushPromises()
    expect(router.currentRoute.value.query.period).toBe('2026-03-01')
    expect(w.find('[data-test=period-words]').text()).toBe('Mart 2026')
  })

  it('shows the twelve months of a YEARLY period and steps a year', async () => {
    vi.mocked(duesApi.course).mockResolvedValue(view({ billingPeriod: 'YEARLY', reference: '2026-03-01' }) as never)
    const { w, router } = await mountTab(BASE, CourseDuesTab, { billingPeriod: 'YEARLY' })
    expect(w.find('[data-test=period-words]').text()).toBe('Mart 2026 - Şubat 2027')
    await w.find('[data-test=next]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.period).toBe('2027-03-01')
  })

  it('PER_TERM has a start date and a term name, PER_SESSION a lesson date, ONE_TIME no picker', async () => {
    vi.mocked(duesApi.course).mockResolvedValue(view({ billingPeriod: 'PER_TERM', reference: '2026-09-14' }) as never)
    const term = await mountTab(`${BASE}?period=2026-09-14`, CourseDuesTab, { billingPeriod: 'PER_TERM' })
    expect(term.w.find('[data-test=term-label]').exists()).toBe(true)
    await term.w.find('[data-test=term-label]').setValue('Güz dönemi')
    expect(term.w.find('[data-test=period-words]').text()).toBe('Güz dönemi (14 Eylül 2026)')
    expect(term.w.find('[data-test=previous]').exists()).toBe(false)
    term.w.unmount()

    vi.mocked(duesApi.course).mockResolvedValue(view({ billingPeriod: 'PER_SESSION', reference: '2026-09-14' }) as never)
    const session = await mountTab(`${BASE}?period=2026-09-14`, CourseDuesTab, { billingPeriod: 'PER_SESSION' })
    expect(session.w.find('[data-test=term-label]').exists()).toBe(false)
    expect(picker(session.w, '[data-test=period-date]').value).toBe('2026-09-14')
    picker(session.w, '[data-test=period-date]').set('2026-09-21')
    await flushPromises()
    expect(session.router.currentRoute.value.query.period).toBe('2026-09-21')
    session.w.unmount()

    vi.mocked(duesApi.course).mockResolvedValue(view({ billingPeriod: 'ONE_TIME', reference: null, records: [], notRecorded: [missing('4', { periodStart: null })] }) as never)
    const once = await mountTab(BASE, CourseDuesTab, { billingPeriod: 'ONE_TIME' })
    expect(duesApi.course).toHaveBeenLastCalledWith('p1', 'c1', null)
    expect(once.w.find('[data-test=one-time]').exists()).toBe(true)
    expect(once.w.find('[data-test=period-words]').exists()).toBe(false)
    expect(once.w.find('[data-test=several]').exists()).toBe(false)
  })

  it('sends the term name as periodLabel when recording a PER_TERM period', async () => {
    vi.mocked(duesApi.course).mockResolvedValue(view({ billingPeriod: 'PER_TERM', reference: '2026-09-14', notRecorded: [missing('4', { periodStart: '2026-09-14' })] }) as never)
    vi.mocked(duesApi.record).mockResolvedValue(rec() as never)
    const { w } = await mountTab(`${BASE}?period=2026-09-14`, CourseDuesTab, { billingPeriod: 'PER_TERM' })
    await w.find('[data-test=term-label]').setValue('Güz dönemi')
    await w.find('[data-test=missing-4] [data-test=mark-paid]').trigger('click')
    await w.find('[data-test=quick-form]').trigger('submit')
    await flushPromises()
    expect(duesApi.record).toHaveBeenCalledWith('p1', 'c1', { studentId: '4', period: '2026-09-14', periodLabel: 'Güz dönemi', paidOn: '2026-12-08' })
  })

  it('a course that became free lists its old records (no period asked) and offers nothing to record', async () => {
    vi.mocked(duesApi.course).mockResolvedValue(
      view({ billingPeriod: null, priceAmount: null, currency: null, reference: null, notRecorded: [], courseFree: true, recordedCount: 2, recordedTotal: 2700 }) as never,
    )
    const { w } = await mountTab(BASE, CourseDuesTab, { free: true, priceAmount: null, billingPeriod: null })
    expect(duesApi.course).toHaveBeenCalledWith('p1', 'c1', null)
    expect(w.text()).toContain(t.dues.free.title)
    expect(w.text()).toContain(t.dues.free.oldRecords)
    expect(w.find('a[href="/panel/courses/c1/schedule"]').exists()).toBe(true)
    expect(w.find('[data-test=record-d1]').exists()).toBe(true)
    expect(w.find('[data-test=record-d3]').exists()).toBe(true) // the cancelled one stays visible
    expect(w.find('[data-test=mark-paid]').exists()).toBe(false)
    expect(w.find('[data-test=pick]').exists()).toBe(false)
    expect(w.find('[data-test=bulk-bar]').exists()).toBe(false)
  })

  it('a free course with no records says so', async () => {
    vi.mocked(duesApi.course).mockResolvedValue(view({ billingPeriod: null, priceAmount: null, records: [], notRecorded: [], courseFree: true, recordedCount: 0, recordedTotal: 0 }) as never)
    const { w } = await mountTab(BASE, CourseDuesTab, { free: true, priceAmount: null, billingPeriod: null })
    expect(w.find('[data-test=free-none]').text()).toBe(t.dues.free.noRecords)
  })

  describe('"Ödendi" for one student', () => {
    const open = async () => {
      const m = await mountTab(BASE, CourseDuesTab)
      await m.w.find('[data-test=missing-4] [data-test=mark-paid]').trigger('click')
      return m
    }

    it('opens a form with the amount pre-filled, today as the day, and records with the student own period', async () => {
      vi.mocked(duesApi.record).mockResolvedValue(rec() as never)
      const { w } = await open()
      expect(w.find('[data-test=will-record]').text()).toBe('Kaydedilecek tutar: 1.200 TL')
      expect(w.find('[data-test=amount]').exists()).toBe(false)
      expect(picker(w, '[data-test=paid-on]').value).toBe('2026-12-08')
      await w.find('[data-test=quick-form]').trigger('submit')
      await flushPromises()
      expect(duesApi.record).toHaveBeenCalledWith('p1', 'c1', { studentId: '4', period: '2026-12-01', paidOn: '2026-12-08' })
      expect(w.text()).toContain(t.dues.quick.recorded('Ad4 Demir'))
      expect(w.find('[data-test=quick-form]').exists()).toBe(false)
      expect(duesApi.course).toHaveBeenCalledTimes(2) // the list is read again
    })

    it('"Farklı tutar gir" shows the amount, which takes a comma or a point', async () => {
      vi.mocked(duesApi.record).mockResolvedValue(rec() as never)
      const { w } = await open()
      await w.find('[data-test=different-amount]').trigger('click')
      expect(w.find<HTMLInputElement>('[data-test=amount]').element.value).toBe('1200')
      await w.find('[data-test=amount]').setValue('1250,50')
      expect(w.find('[data-test=different-note]').exists()).toBe(true)
      await w.find('[data-test=note]').setValue('  elden  ')
      await w.find('[data-test=quick-form]').trigger('submit')
      await flushPromises()
      expect(duesApi.record).toHaveBeenLastCalledWith('p1', 'c1', { studentId: '4', period: '2026-12-01', amount: 1250.5, paidOn: '2026-12-08', note: 'elden' })
      // the other style of writing
      await w.find('[data-test=missing-5] [data-test=mark-paid]').trigger('click')
      await w.find('[data-test=different-amount]').trigger('click')
      await w.find('[data-test=amount]').setValue('1250.50')
      await w.find('[data-test=quick-form]').trigger('submit')
      await flushPromises()
      expect(vi.mocked(duesApi.record).mock.calls.at(-1)![2].amount).toBe(1250.5)
    })

    it('refuses a bad amount or day before asking the API', async () => {
      const { w } = await open()
      await w.find('[data-test=different-amount]').trigger('click')
      await w.find('[data-test=amount]').setValue('abc')
      picker(w, '[data-test=paid-on]').set('2026-12-20')
      await w.find('[data-test=quick-form]').trigger('submit')
      await flushPromises()
      expect(w.text()).toContain(t.dues.fields.amountInvalid)
      expect(w.text()).toContain(t.dues.fields.paidOnFuture)
      expect(duesApi.record).not.toHaveBeenCalled()
    })

    it('says an API refusal in words inside the form and reads the list again when somebody was faster', async () => {
      vi.mocked(duesApi.record).mockRejectedValue(new ApiError(409, 'DUES_ALREADY_RECORDED', 'server text'))
      const { w } = await open()
      await w.find('[data-test=quick-form]').trigger('submit')
      await flushPromises()
      expect(w.find('[data-test=quick-error]').text()).toBe(t.errors.byCode.DUES_ALREADY_RECORDED)
      expect(w.text()).not.toContain('server text')
      expect(duesApi.course).toHaveBeenCalledTimes(2)
    })

    it('says "not enrolled" in the words of Aidat', async () => {
      vi.mocked(duesApi.record).mockRejectedValue(new ApiError(400, 'STUDENT_NOT_ENROLLED', 'x'))
      const { w } = await open()
      await w.find('[data-test=quick-form]').trigger('submit')
      await flushPromises()
      expect(w.find('[data-test=quick-error]').text()).toBe(t.dues.errors.notEnrolled)
    })

    it('"Vazgeç" closes the form without writing', async () => {
      const { w } = await open()
      await w.find('[data-test=quick-cancel]').trigger('click')
      expect(w.find('[data-test=quick-form]').exists()).toBe(false)
      expect(duesApi.record).not.toHaveBeenCalled()
    })
  })

  describe('bulk', () => {
    it('records the ticked students for the period of the screen and lists the skipped ones with reasons', async () => {
      vi.mocked(duesApi.bulk).mockResolvedValue({
        records: [rec()],
        skipped: [{ studentId: '5', firstName: 'Ad5', lastName: 'Demir', reason: 'ALREADY_RECORDED' }],
      } as never)
      const { w } = await mountTab(BASE, CourseDuesTab)
      expect(w.find('[data-test=bulk-bar]').exists()).toBe(false)
      const picks = w.findAll('[data-test=pick]')
      await picks[0]!.setValue(true)
      await picks[1]!.setValue(true)
      expect(w.find('[data-test=bulk-count]').text()).toBe('2 öğrenci seçili')
      expect(w.find('[data-test=bulk-save]').text()).toBe('Seçilenleri ödendi olarak kaydet')
      await w.find('[data-test=bulk-save]').trigger('click')
      await flushPromises()
      expect(duesApi.bulk).toHaveBeenCalledWith('p1', 'c1', { studentIds: ['4', '5'], period: '2026-12-01', paidOn: '2026-12-08' })
      expect(w.text()).toContain(t.dues.bulk.done(1))
      const skipped = w.find('[data-test=skipped]')
      expect(skipped.text()).toContain('Ad5 Demir: Bu dönem için zaten kayıt var.')
      expect(w.find('[data-test=bulk-bar]').exists()).toBe(false)
    })

    it('"Hepsini seç" ticks every row without a record', async () => {
      const { w } = await mountTab(BASE, CourseDuesTab)
      await w.find('[data-test=select-all]').trigger('click')
      expect(w.find('[data-test=bulk-count]').text()).toBe('2 öğrenci seçili')
    })

    it('sends a yearly course in groups of the same period start', async () => {
      vi.mocked(duesApi.course).mockResolvedValue(
        view({ billingPeriod: 'YEARLY', records: [], recordedCount: 0, recordedTotal: 0, notRecorded: [missing('4', { periodStart: '2026-03-01' }), missing('5', { periodStart: '2026-05-01' })] }) as never,
      )
      vi.mocked(duesApi.bulk).mockResolvedValue({ records: [rec()], skipped: [] } as never)
      const { w } = await mountTab(BASE, CourseDuesTab, { billingPeriod: 'YEARLY' })
      await w.find('[data-test=select-all]').trigger('click')
      await w.find('[data-test=bulk-save]').trigger('click')
      await flushPromises()
      expect(duesApi.bulk).toHaveBeenCalledTimes(2)
      expect(duesApi.bulk).toHaveBeenCalledWith('p1', 'c1', { studentIds: ['4'], period: '2026-03-01', paidOn: '2026-12-08' })
      expect(duesApi.bulk).toHaveBeenCalledWith('p1', 'c1', { studentIds: ['5'], period: '2026-05-01', paidOn: '2026-12-08' })
    })

    it('refuses a paid-on day after today', async () => {
      const { w } = await mountTab(BASE, CourseDuesTab)
      await w.findAll('[data-test=pick]')[0]!.setValue(true)
      ;(w.findComponent<{ new (): object }>('[data-test=bulk-paid-on]').vm as unknown as { $emit: (e: string, v: string) => void }).$emit('update:modelValue', '2026-12-30')
      await flushPromises()
      await w.find('[data-test=bulk-save]').trigger('click')
      await flushPromises()
      expect(w.text()).toContain(t.dues.fields.paidOnFuture)
      expect(duesApi.bulk).not.toHaveBeenCalled()
    })
  })

  describe('several periods for one student', () => {
    it('builds consecutive months, lets one go, and records them all together', async () => {
      vi.mocked(duesApi.multiPeriod).mockResolvedValue([rec(), rec(), rec()] as never)
      const { w } = await mountTab(BASE, CourseDuesTab)
      await w.find('[data-test=missing-4] [data-test=several]').trigger('click')
      expect(w.find('[data-test=multi-none]').exists()).toBe(true)
      await w.find('[data-test=multi-count]').setValue('3')
      await w.find('[data-test=add-run]').trigger('click')
      expect(w.findAll('[data-test=chosen]').map((l) => l.find('span').text())).toEqual(['Aralık 2026', 'Ocak 2027', 'Şubat 2027'])
      expect(w.find('[data-test=multi-count-text]').text()).toBe('3 dönem seçili')
      await w.findAll('[data-test=chosen] button')[1]!.trigger('click')
      expect(w.findAll('[data-test=chosen]')).toHaveLength(2)
      await w.find('[data-test=multi-form]').trigger('submit')
      await flushPromises()
      expect(duesApi.multiPeriod).toHaveBeenCalledWith('p1', 'c1', { studentId: '4', periods: ['2026-12-01', '2027-02-01'], paidOn: '2026-12-08' })
      expect(w.text()).toContain(t.dues.multi.recorded('Ad4 Demir', 3))
    })

    it('a per-term course lets each term be named and sends the names parallel to the periods', async () => {
      vi.mocked(duesApi.course).mockResolvedValue(view({ billingPeriod: 'PER_TERM', reference: null, notRecorded: [missing('4', { periodStart: null, periodEnd: null })] }) as never)
      vi.mocked(duesApi.multiPeriod).mockResolvedValue([rec(), rec()] as never)
      const { w } = await mountTab(BASE, CourseDuesTab, { billingPeriod: 'PER_TERM' })
      await w.find('[data-test=missing-4] [data-test=several]').trigger('click')
      const date = w.findAllComponents({ name: 'DateField' }).find((c) => c.attributes('data-test') === 'multi-date')!
      await date.vm.$emit('update:modelValue', '2026-09-14')
      await w.find('[data-test=add-one]').trigger('click')
      await date.vm.$emit('update:modelValue', '2027-02-01')
      await w.find('[data-test=add-one]').trigger('click')
      const names = w.findAll<HTMLInputElement>('[data-test=term-name]')
      expect(names).toHaveLength(2)
      await names[0]!.setValue('  Güz dönemi ')
      await w.find('[data-test=multi-form]').trigger('submit')
      await flushPromises()
      expect(duesApi.multiPeriod).toHaveBeenCalledWith('p1', 'c1', {
        studentId: '4', periods: ['2026-09-14', '2027-02-01'], periodLabels: ['Güz dönemi', ''], paidOn: '2026-12-08',
      })
    })

    it('without any term name no periodLabels are sent, and a monthly course never shows the name field', async () => {
      vi.mocked(duesApi.course).mockResolvedValue(view({ billingPeriod: 'PER_TERM', reference: null, notRecorded: [missing('4', { periodStart: null, periodEnd: null })] }) as never)
      vi.mocked(duesApi.multiPeriod).mockResolvedValue([rec()] as never)
      const a = await mountTab(BASE, CourseDuesTab, { billingPeriod: 'PER_TERM' })
      await a.w.find('[data-test=missing-4] [data-test=several]').trigger('click')
      await a.w.findAllComponents({ name: 'DateField' }).find((c) => c.attributes('data-test') === 'multi-date')!.vm.$emit('update:modelValue', '2026-09-14')
      await a.w.find('[data-test=add-one]').trigger('click')
      await a.w.find('[data-test=multi-form]').trigger('submit')
      await flushPromises()
      expect(vi.mocked(duesApi.multiPeriod).mock.calls[0]![2]).not.toHaveProperty('periodLabels')
      a.w.unmount()
      vi.mocked(duesApi.course).mockResolvedValue(view() as never)
      const b = await mountTab(BASE, CourseDuesTab)
      await b.w.find('[data-test=missing-4] [data-test=several]').trigger('click')
      await b.w.find('[data-test=add-run]').trigger('click')
      expect(b.w.find('[data-test=term-name]').exists()).toBe(false)
    })

    it('needs at least one period and stops at 36', async () => {
      const { w } = await mountTab(BASE, CourseDuesTab)
      await w.find('[data-test=missing-4] [data-test=several]').trigger('click')
      await w.find('[data-test=multi-form]').trigger('submit')
      expect(w.find('[data-test=multi-message]').text()).toBe(t.dues.multi.needOne)
      expect(duesApi.multiPeriod).not.toHaveBeenCalled()
      // 36 months from December 2025 are all within the 24 months ahead the API takes
      await w.find('[data-test=multi-form] [data-test=year]').setValue('2025')
      await w.find('[data-test=multi-count]').setValue('36')
      await w.find('[data-test=add-run]').trigger('click')
      expect(w.findAll('[data-test=chosen]')).toHaveLength(36)
      await w.find('[data-test=add-one]').trigger('click') // 2025-12 is already in the list: nothing changes
      expect(w.findAll('[data-test=chosen]')).toHaveLength(36)
      await w.find('[data-test=multi-form] [data-test=month]').setValue('11') // a 37th period
      await w.find('[data-test=add-one]').trigger('click')
      expect(w.findAll('[data-test=chosen]')).toHaveLength(36)
      expect(w.find('[data-test=multi-message]').text()).toBe(t.dues.multi.full)
    })

    it('does not add periods more than 24 months ahead', async () => {
      const { w } = await mountTab(BASE, CourseDuesTab)
      await w.find('[data-test=missing-4] [data-test=several]').trigger('click')
      await w.find('[data-test=multi-count]').setValue('36')
      await w.find('[data-test=add-run]').trigger('click')
      expect(w.findAll('[data-test=chosen]')).toHaveLength(25) // December 2026 to December 2028
    })

    it('reports an API refusal in words (a period that already has a record)', async () => {
      vi.mocked(duesApi.multiPeriod).mockRejectedValue(new ApiError(409, 'DUES_ALREADY_RECORDED', 'x'))
      const { w } = await mountTab(BASE, CourseDuesTab)
      await w.find('[data-test=missing-4] [data-test=several]').trigger('click')
      await w.find('[data-test=add-one]').trigger('click')
      await w.find('[data-test=multi-form]').trigger('submit')
      await flushPromises()
      expect(w.find('[data-test=multi-error]').text()).toBe(t.errors.byCode.DUES_ALREADY_RECORDED)
    })
  })

  describe('the plan', () => {
    it('without DUES hides every write, says so calmly, and keeps the list and the Excel button', async () => {
      plan(false)
      const { w } = await mountTab(BASE, CourseDuesTab)
      expect(w.find('[data-test=plan-notice]').exists()).toBe(true)
      for (const sel of ['mark-paid', 'several', 'pick', 'select-all', 'bulk-bar']) expect(w.find(`[data-test=${sel}]`).exists(), sel).toBe(false)
      expect(w.find('[data-test=record-d1]').exists()).toBe(true)
      expect(w.find('[data-test=missing-4]').text()).toContain('Kaydı yok')
      expect(w.find('[data-test=export-toggle]').exists()).toBe(true)
    })

    it('says PLAN_FEATURE_NOT_INCLUDED in words when the API refuses a write', async () => {
      vi.mocked(duesApi.record).mockRejectedValue(new ApiError(403, 'PLAN_FEATURE_NOT_INCLUDED', 'server text'))
      const { w } = await mountTab(BASE, CourseDuesTab)
      await w.find('[data-test=missing-4] [data-test=mark-paid]').trigger('click')
      await w.find('[data-test=quick-form]').trigger('submit')
      await flushPromises()
      expect(w.find('[data-test=quick-error]').text()).toBe(t.errors.byCode.PLAN_FEATURE_NOT_INCLUDED)
    })

    it('counts as included while limits are not enforced', async () => {
      plan(false, false)
      const { w } = await mountTab(BASE, CourseDuesTab)
      expect(w.find('[data-test=plan-notice]').exists()).toBe(false)
      expect(w.find('[data-test=mark-paid]').exists()).toBe(true)
    })
  })

  describe('Excel', () => {
    it('downloads the course file for the range after the KVKK tick', async () => {
      vi.mocked(duesApi.exportCourse).mockResolvedValue('kursbul-voleybol-aidat-2026-12-01-2026-12-08.xlsx')
      const { w } = await mountTab(BASE, CourseDuesTab)
      expect(w.find('[data-test=export]').exists()).toBe(false)
      await w.find('[data-test=export-toggle]').trigger('click')
      expect(w.text()).toContain(t.dues.export.kvkk)
      await w.find('[data-test=export] form').trigger('submit')
      expect(w.text()).toContain(t.dues.export.kvkkRequired)
      expect(duesApi.exportCourse).not.toHaveBeenCalled()
      await w.find('[data-test=export] input[type=checkbox]').setValue(true)
      await w.find('[data-test=export] form').trigger('submit')
      await flushPromises()
      expect(duesApi.exportCourse).toHaveBeenCalledWith('p1', 'c1', { from: '2026-12-01', to: '2026-12-08' })
      expect(w.text()).toContain(t.dues.export.done('kursbul-voleybol-aidat-2026-12-01-2026-12-08.xlsx'))
    })
  })

  it('shows a calm error with a retry when the list cannot be read', async () => {
    vi.mocked(duesApi.course).mockRejectedValue(new ApiError(500, 'INTERNAL', 'x'))
    const { w } = await mountTab(BASE, CourseDuesTab)
    expect(w.find('[data-test=summary]').exists()).toBe(false)
    expect(w.text()).toContain(t.errors.generic)
  })
})

describe('the payment reminder of the Aidat tab', () => {
  const on = { enabled: true, startDay: 1, endDay: 5 }

  it('shows a switch (off) on a monthly course, no "Kapalı" text, and opens the days with 1 - 5 when it is turned on', async () => {
    const { w } = await mountTab(BASE, CourseDuesTab)
    expect(w.find('[data-test=reminder]').text()).toContain('Ödeme hatırlatması')
    const sw = w.get('[data-test=reminder-switch]')
    expect(sw.attributes('role')).toBe('switch')
    expect(sw.attributes('aria-checked')).toBe('false')
    expect(sw.attributes('aria-labelledby')).toBe('dues-reminder-title')
    expect(w.find('[data-test=reminder-state]').exists()).toBe(false)
    expect(w.text()).not.toContain('Kapalı')
    expect(duesApi.saveReminder).not.toHaveBeenCalled()
    expect(w.text()).toContain('Aralığın ilk günü ve ödeme kaydı yoksa son günü öğrencilere hatırlatma gönderilir.')
    await w.find('[data-test=reminder-switch]').trigger('click')
    expect((w.find('[data-test=reminder-start]').element as HTMLSelectElement).value).toBe('1')
    expect((w.find('[data-test=reminder-end]').element as HTMLSelectElement).value).toBe('5')
    expect(w.findAll('[data-test=reminder-start] option')).toHaveLength(31)
    expect(w.get('[data-test=reminder-switch]').attributes('aria-checked')).toBe('true')
    expect(duesApi.saveReminder).not.toHaveBeenCalled() // nothing is saved until Kaydet
  })

  it('is hidden for a yearly, a per-term, a one-time and a free course', async () => {
    for (const billingPeriod of ['YEARLY', 'PER_TERM', 'PER_SESSION', 'ONE_TIME']) {
      vi.mocked(duesApi.course).mockResolvedValue(view({ billingPeriod }) as never)
      const { w } = await mountTab(BASE, CourseDuesTab, { billingPeriod })
      expect(w.find('[data-test=reminder]').exists(), billingPeriod).toBe(false)
      w.unmount()
    }
    vi.mocked(duesApi.course).mockResolvedValue(view({ courseFree: true, billingPeriod: null }) as never)
    const free = await mountTab(BASE, CourseDuesTab, { free: true, priceAmount: null, billingPeriod: null })
    expect(free.w.find('[data-test=reminder]').exists()).toBe(false)
  })

  it('saves with a PUT of the two days and then shows them with the switch on', async () => {
    vi.mocked(duesApi.saveReminder).mockResolvedValue({ enabled: true, startDay: 3, endDay: 10 })
    const { w } = await mountTab(BASE, CourseDuesTab)
    await w.find('[data-test=reminder-switch]').trigger('click')
    await w.find('[data-test=reminder-start]').setValue('3')
    await w.find('[data-test=reminder-end]').setValue('10')
    await w.find('[data-test=reminder-save]').trigger('click')
    await flushPromises()
    expect(duesApi.saveReminder).toHaveBeenCalledWith('p1', 'c1', { startDay: 3, endDay: 10 })
    expect((w.find('[data-test=reminder-start]').element as HTMLSelectElement).value).toBe('3')
    expect(w.get('[data-test=reminder-switch]').attributes('aria-checked')).toBe('true')
    expect(w.text()).toContain('Hatırlatma kaydedildi.')
  })

  it('shows the saved days of a reminder that is on, and turning the switch off calls DELETE', async () => {
    vi.mocked(duesApi.course).mockResolvedValue(view({ reminder: { enabled: true, startDay: 2, endDay: 9 } }) as never)
    vi.mocked(duesApi.removeReminder).mockResolvedValue(undefined)
    const { w } = await mountTab(BASE, CourseDuesTab)
    expect((w.find('[data-test=reminder-start]').element as HTMLSelectElement).value).toBe('2')
    expect((w.find('[data-test=reminder-end]').element as HTMLSelectElement).value).toBe('9')
    expect(w.get('[data-test=reminder-switch]').attributes('aria-checked')).toBe('true')
    await w.find('[data-test=reminder-switch]').trigger('click')
    await flushPromises()
    expect(duesApi.removeReminder).toHaveBeenCalledWith('p1', 'c1')
    expect(w.get('[data-test=reminder-switch]').attributes('aria-checked')).toBe('false')
    expect(w.find('[data-test=reminder-start]').exists()).toBe(false)
    expect(w.text()).toContain('Hatırlatma kapatıldı.')
  })

  it('blocks a start day after the end day on the client', async () => {
    const { w } = await mountTab(BASE, CourseDuesTab)
    await w.find('[data-test=reminder-switch]').trigger('click')
    await w.find('[data-test=reminder-start]').setValue('20')
    await w.find('[data-test=reminder-end]').setValue('10')
    await w.find('[data-test=reminder-save]').trigger('click')
    await flushPromises()
    expect(duesApi.saveReminder).not.toHaveBeenCalled()
    expect(w.find('[data-test=reminder-error]').text()).toBe('Başlangıç günü bitiş gününden sonra olamaz.')
  })

  it('says the error of the API in our own words', async () => {
    vi.mocked(duesApi.saveReminder).mockRejectedValue(new ApiError(400, 'DUES_REMINDER_MONTHLY_ONLY', 'server text'))
    const { w } = await mountTab(BASE, CourseDuesTab)
    await w.find('[data-test=reminder-switch]').trigger('click')
    await w.find('[data-test=reminder-save]').trigger('click')
    await flushPromises()
    expect(w.find('[data-test=reminder-error]').text()).toBe(t.errors.byCode.DUES_REMINDER_MONTHLY_ONLY)
    expect(w.text()).not.toContain('server text')
    vi.mocked(duesApi.saveReminder).mockRejectedValue(new ApiError(403, 'PLAN_FEATURE_NOT_INCLUDED', 'x'))
    await w.find('[data-test=reminder-save]').trigger('click')
    await flushPromises()
    expect(w.find('[data-test=reminder-error]').text()).toContain('Profesyonel')
  })

  it('on a plan without Aidat it only says what is set, with a disabled switch', async () => {
    plan(false)
    vi.mocked(duesApi.course).mockResolvedValue(view({ reminder: on }) as never)
    const { w } = await mountTab(BASE, CourseDuesTab)
    expect(w.find('[data-test=reminder-state]').text()).toContain('Her ayın 1. ile 5. günü arası')
    expect(w.get('[data-test=reminder-switch]').attributes('disabled')).toBeDefined()
    expect(w.find('[data-test=reminder-save]').exists()).toBe(false)
  })
})

describe('one aidat record', () => {
  const REC = `${BASE}/d1`
  const open = (over: Record<string, unknown> = {}) => {
    vi.mocked(duesApi.get).mockResolvedValue(rec(over) as never)
    return mountTab(REC, CourseDuesRecordTab)
  }
  const rows = (w: Awaited<ReturnType<typeof open>>['w']) => w.find('[data-test=facts]').text()

  it('shows the details: student, period, amount, day, note, status, who recorded it', async () => {
    const { w } = await open({ note: 'elden', amount: 1500, differentAmountEntered: true })
    expect(duesApi.get).toHaveBeenCalledWith('p1', 'c1', 'd1')
    expect(rows(w)).toContain('Ayşe Yılmaz')
    expect(w.find('[data-test=period]').text()).toBe('Aralık 2026')
    expect(w.find('[data-test=amount-text]').text()).toBe('1.500 TL')
    expect(w.find('[data-test=different]').text()).toContain('Kayıt sırasındaki ücret 1.200 TL idi.')
    expect(rows(w)).toContain('3 Aralık 2026')
    expect(rows(w)).toContain('elden')
    expect(rows(w)).toContain('Ödendi')
    expect(rows(w)).toContain('Ece Hoca')
    expect(w.find('[data-test=back]').attributes('href')).toBe(`${BASE}?period=2026-12-01`)
    expect(w.text()).not.toMatch(/makbuz|fatura/i)
  })

  it('says a one-time record as "Tek seferlik"', async () => {
    const { w } = await open({ billingPeriod: 'ONE_TIME', periodStart: null, periodEnd: null })
    expect(w.find('[data-test=period]').text()).toBe('Tek seferlik')
    expect(w.find('[data-test=back]').attributes('href')).toBe(BASE)
  })

  it('corrects with the version it read: amount, paid-on day and note', async () => {
    vi.mocked(duesApi.correct).mockResolvedValue(rec({ version: 4, amount: 1000 }) as never)
    const { w } = await open()
    expect(w.find<HTMLInputElement>('[data-test=amount]').element.value).toBe('1200')
    await w.find('[data-test=amount]').setValue('1.000')
    picker(w, '[data-test=paid-on]').set('2026-12-02')
    await w.find('[data-test=note]').setValue('düzeltildi')
    await w.find('[data-test=correct-form]').trigger('submit')
    await flushPromises()
    expect(duesApi.correct).toHaveBeenCalledWith('p1', 'c1', 'd1', { version: 3, amount: 1000, paidOn: '2026-12-02', note: 'düzeltildi' })
    expect(w.text()).toContain(t.dues.record.corrected)
    expect(w.find('[data-test=amount-text]').text()).toBe('1.000 TL')
  })

  it('refuses an empty amount without asking the API', async () => {
    const { w } = await open()
    await w.find('[data-test=amount]').setValue('')
    await w.find('[data-test=correct-form]').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.dues.fields.amountEmpty)
    expect(duesApi.correct).not.toHaveBeenCalled()
  })

  it('loads the latest and says so when the version is stale (409)', async () => {
    const { w } = await open()
    vi.mocked(duesApi.correct).mockRejectedValue(new ApiError(409, 'STALE_VERSION', 'x'))
    vi.mocked(duesApi.get).mockResolvedValue(rec({ version: 5, amount: 1100 }) as never)
    await w.find('[data-test=correct-form]').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.dues.record.stale)
    expect(duesApi.get).toHaveBeenCalledTimes(2)
    expect(w.find('[data-test=amount-text]').text()).toBe('1.100 TL')
  })

  it('asks for a reason, then "are you sure", then cancels with the version and the reason', async () => {
    vi.mocked(duesApi.cancel).mockResolvedValue(rec({ version: 4, status: 'CANCELLED', cancelReason: 'yanlış öğrenci', cancelledAt: '2026-12-08T09:00:00Z', cancelledByName: 'Ece Hoca' }) as never)
    const { w } = await open()
    await w.find('[data-test=cancel-form]').trigger('submit')
    expect(w.text()).toContain(t.dues.record.reasonRequired)
    expect(w.find('dialog').attributes('open')).toBeUndefined()
    await w.find('[data-test=reason]').setValue('  yanlış öğrenci  ')
    await w.find('[data-test=cancel-form]').trigger('submit')
    await flushPromises()
    const dialog = w.find('dialog')
    expect(dialog.attributes('open')).toBeDefined()
    expect(dialog.text()).toContain('Kayıt iptal edilir; geçmişte görünmeye devam eder.')
    expect(duesApi.cancel).not.toHaveBeenCalled()
    await dialog.find('.btn.danger').trigger('click')
    await flushPromises()
    expect(duesApi.cancel).toHaveBeenCalledWith('p1', 'c1', 'd1', { version: 3, reason: 'yanlış öğrenci' })
    expect(w.text()).toContain(t.dues.record.cancelled)
    expect(w.find('[data-test=cancel-reason]').text()).toBe('yanlış öğrenci')
    expect(w.find('[data-test=correct-form]').exists()).toBe(false) // a cancelled record cannot be corrected
    expect(w.find('[data-test=cancel-form]').exists()).toBe(false)
  })

  it('"Vazgeç" in the dialog cancels nothing', async () => {
    const { w } = await open()
    await w.find('[data-test=reason]').setValue('yanlış')
    await w.find('[data-test=cancel-form]').trigger('submit')
    await flushPromises()
    await w.find('dialog .btn.quiet').trigger('click')
    expect(duesApi.cancel).not.toHaveBeenCalled()
  })

  it('has no delete button: records are never deleted', async () => {
    const { w } = await open()
    expect(w.text()).not.toMatch(/\bSil\b/)
  })

  it('shows a cancelled record read-only with its reason', async () => {
    const { w } = await open({ status: 'CANCELLED', cancelReason: 'yanlış kayıt', cancelledAt: '2026-12-04T10:00:00Z', cancelledByName: 'Ece Hoca' })
    expect(rows(w)).toContain('İptal edildi')
    expect(w.find('[data-test=cancel-reason]').text()).toBe('yanlış kayıt')
    expect(w.find('[data-test=cancelled-note]').exists()).toBe(true)
    expect(w.find('form').exists()).toBe(false)
  })

  it('reads on every plan but hides the two changes without DUES', async () => {
    plan(false)
    const { w } = await open()
    expect(w.find('[data-test=plan-notice]').exists()).toBe(true)
    expect(w.find('form').exists()).toBe(false)
    expect(rows(w)).toContain('Ayşe Yılmaz')
  })

  it('says when the record is not found', async () => {
    vi.mocked(duesApi.get).mockRejectedValue(new ApiError(404, 'DUES_NOT_FOUND', 'x'))
    const { w } = await mountTab(REC, CourseDuesRecordTab)
    expect(w.text()).toContain(t.dues.record.notFoundTitle)
  })
})

describe('the Aidat page', () => {
  const totals = (over: Record<string, unknown> = {}) => ({
    from: '2026-01-01', to: '2026-12-08', currency: 'TRY',
    rows: [
      { billingPeriod: 'MONTHLY', periodStart: '2026-11-01', count: 12, total: 14400 },
      { billingPeriod: 'MONTHLY', periodStart: '2026-12-01', count: 3, total: 3600.5 },
      { billingPeriod: 'ONE_TIME', periodStart: null, count: 2, total: 500 },
    ],
    totalCount: 17, totalAmount: 18500.5,
    courses: [
      { courseId: 'c1', courseName: 'Voleybol', count: 12, total: 14400 },
      { courseId: 'c3', courseName: 'Yüzme', count: 5, total: 4100.5 },
    ],
    ...over,
  })
  const statusRow = (over: Record<string, unknown> = {}) => ({
    courseId: 'c1', courseName: 'Voleybol', billingPeriod: 'MONTHLY', studentId: 's1', firstName: 'Ayşe', lastName: 'Yılmaz', enrolmentId: 'e1',
    currentPeriodStart: '2026-12-01', currentPeriodEnd: '2026-12-31', lastPaidPeriodStart: '2026-11-01', paidUntil: '2026-11-30', lastPaidOn: '2026-11-03',
    overdue: true, ...over,
  })
  const courses = [
    { id: 'c1', name: 'Voleybol', free: false, billingPeriod: 'MONTHLY', priceAmount: 1200 },
    { id: 'c2', name: 'Açık Atölye', free: true, billingPeriod: null, priceAmount: null },
    { id: 'c3', name: 'Yüzme', free: false, billingPeriod: 'YEARLY', priceAmount: 9000 },
  ]
  async function openPage(path = '/panel/dues') {
    vi.mocked(duesApi.totals).mockResolvedValue(totals() as never)
    vi.mocked(duesApi.status).mockResolvedValue(pageOf([statusRow(), statusRow({ studentId: 's2', firstName: 'Can', lastName: 'Kaya', enrolmentId: 'e2', overdue: false, paidUntil: '2027-01-31' }), statusRow({ courseId: 'c4', courseName: 'Satranç', billingPeriod: 'PER_TERM', studentId: 's3', firstName: 'Eda', lastName: 'Çelik', enrolmentId: 'e3', overdue: null, paidUntil: null })]) as never)
    vi.mocked(courseApi.list).mockResolvedValue(pageOf(courses) as never)
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/panel/dues', component: page }, { path: '/panel/courses/:id/dues', component: page }, { path: '/panel/students/:id', component: page }],
    })
    await router.push(path)
    await router.isReady()
    const w = mount(DuesView, { global: { plugins: [router] }, attachTo: document.body })
    await flushPromises()
    return { w, router }
  }

  it('reads this year up to today by default and shows the sum blocks and a plain table', async () => {
    const { w } = await openPage()
    expect(duesApi.totals).toHaveBeenCalledWith('p1', { from: '2026-01-01', to: '2026-12-08', courseId: undefined })
    const rows = w.findAll('[data-test=totals-row]')
    expect(rows.map((r) => r.findAll('th, td').map((c) => c.text()))).toEqual([
      ['Kasım 2026', '12', '14.400 TL'],
      ['Aralık 2026', '3', '3.600,50 TL'],
      ['Tek seferlik', '2', '500 TL'],
    ])
    expect(w.find('[data-test=totals-sum]').text()).toContain('17')
    expect(w.find('[data-test=totals-sum]').text()).toContain('18.500,50 TL')
    expect(w.findAll('.stat')).toHaveLength(2)
    expect(w.find('.totals').classes()).toContain('surface')
    expect(w.find('h1').text()).toBe('Aidat')
  })

  it('splits the totals per course, each linking to the Aidat tab of the course', async () => {
    const { w } = await openPage()
    const rows = w.findAll('[data-test=by-course-row]')
    expect(rows.map((r) => r.findAll('th, td').map((c) => c.text()))).toEqual([
      ['Voleybol', '12', '14.400 TL'],
      ['Yüzme', '5', '4.100,50 TL'],
    ])
    expect(rows[0]!.find('a').attributes('href')).toBe('/panel/courses/c1/dues')
  })

  it('leaves the per-course split out when one course is all there is', async () => {
    vi.mocked(duesApi.totals).mockResolvedValue(totals({ courses: [{ courseId: 'c1', courseName: 'Voleybol', count: 17, total: 18500.5 }] }) as never)
    vi.mocked(duesApi.status).mockResolvedValue(pageOf([]) as never)
    vi.mocked(courseApi.list).mockResolvedValue(pageOf(courses) as never)
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/panel/dues', component: page }] })
    await router.push('/panel/dues')
    const w = mount(DuesView, { global: { plugins: [router] }, attachTo: document.body })
    await flushPromises()
    expect(w.find('[data-test=by-course]').exists()).toBe(false)
  })

  it('shows the paid-until view: the day paid until, Gecikti or Ödendi, and no rule for per-term courses', async () => {
    const { w } = await openPage()
    expect(duesApi.status).toHaveBeenCalledWith('p1', { courseId: undefined, overdueOnly: false, page: 0, size: 20 })
    const rows = w.findAll('[data-test=status-row]')
    expect(rows.map((r) => r.findAll('th, td').map((c) => c.text()))).toEqual([
      ['Ayşe Yılmaz', 'Voleybol', '30 Kasım 2026', t.status.overdue],
      ['Can Kaya', 'Voleybol', '31 Ocak 2027', t.status.paid],
      ['Eda Çelik', 'Satranç', t.dues.page.status.none, '–'],
    ])
    expect(rows[0]!.find('a').attributes('href')).toBe('/panel/students/s1')
    expect(w.find('[data-test=status-norule]').exists()).toBe(false)
  })

  it('filters the paid-until view to the overdue ones and to one course, kept in the address', async () => {
    const { w, router } = await openPage('/panel/dues?from=2026-11-01&to=2026-11-30')
    const options = w.findAll('[data-test=status-filter] option').map((a) => a.text())
    expect(options).toEqual([t.dues.page.status.filterAll, t.dues.page.status.filterPaid, t.dues.page.status.filterOverdue])
    // the status select and the Kurs select are on one row
    expect(w.get('.status-filters').findAll('select').map((x) => x.attributes('data-test'))).toEqual(['status-filter', 'status-course'])
    expect(w.find('nav.filters').exists()).toBe(false)
    await w.get('[data-test=status-filter]').setValue('overdue')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ from: '2026-11-01', to: '2026-11-30', overdue: '1' })
    expect(duesApi.status).toHaveBeenLastCalledWith('p1', { courseId: undefined, overdueOnly: true, page: 0, size: 20 })
    await w.find('[data-test=status-course]').setValue('c1')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ from: '2026-11-01', to: '2026-11-30', overdue: '1', statusCourse: 'c1' })
    expect(duesApi.status).toHaveBeenLastCalledWith('p1', { courseId: 'c1', overdueOnly: true, page: 0, size: 20 })
    // the totals were not asked again for a status filter
    expect(vi.mocked(duesApi.totals).mock.calls).toHaveLength(1)
  })

  it('"Zamanında ödenenler" shows the rows that are not overdue, kept in the address', async () => {
    const { w, router } = await openPage()
    await w.get('[data-test=status-filter]').setValue('paid')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ paid: '1' })
    expect(duesApi.status).toHaveBeenLastCalledWith('p1', { courseId: undefined, overdueOnly: false, page: 0, size: 20 })
    const names = w.findAll('[data-test=status-row]').map((r) => r.find('th').text())
    expect(names).toEqual(['Can Kaya', 'Eda Çelik'])
    expect((w.get('[data-test=status-filter]').element as HTMLSelectElement).value).toBe('paid')
    await w.get('[data-test=status-filter]').setValue('all')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({})
    expect(w.findAll('[data-test=status-row]')).toHaveLength(3)
  })

  it('says in words when nobody is overdue', async () => {
    const { w } = await openPage('/panel/dues?overdue=1')
    vi.mocked(duesApi.status).mockResolvedValue(pageOf([]) as never)
    await w.find('[data-test=status-course]').setValue('c1')
    await flushPromises()
    expect(w.find('[data-test=status-empty]').text()).toBe(t.dues.page.status.emptyOverdue)
  })

  it('keeps the range and the course in the address', async () => {
    const { w, router } = await openPage('/panel/dues?from=2026-11-01&to=2026-11-30&courseId=c1')
    expect(duesApi.totals).toHaveBeenLastCalledWith('p1', { from: '2026-11-01', to: '2026-11-30', courseId: 'c1' })
    expect(picker(w, '[data-test=range]').value).toEqual({ from: '2026-11-01', to: '2026-11-30' })
    expect(w.find<HTMLSelectElement>('[data-test=course]').element.value).toBe('c1')
    picker(w, '[data-test=range]').set({ from: '2026-10-01', to: '2026-11-30' })
    await w.find('[data-test=course]').setValue('')
    await w.find('[data-test=totals-form]').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ from: '2026-10-01', to: '2026-11-30' })
    expect(duesApi.totals).toHaveBeenLastCalledWith('p1', { from: '2026-10-01', to: '2026-11-30', courseId: undefined })
  })

  it('refuses a range that runs backwards', async () => {
    const { w, router } = await openPage()
    picker(w, '[data-test=range]').set({ from: '2026-12-30', to: '2026-12-08' })
    await w.find('[data-test=totals-form]').trigger('submit')
    expect(w.text()).toContain(t.dues.page.rangeOrder)
    expect(router.currentRoute.value.query).toEqual({})
  })

  it('says an empty range in words and a bad range from the API in its own words', async () => {
    vi.mocked(duesApi.totals).mockResolvedValue(totals({ rows: [], totalCount: 0, totalAmount: 0 }) as never)
    vi.mocked(courseApi.list).mockResolvedValue(pageOf(courses) as never)
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/panel/dues', component: page }] })
    await router.push('/panel/dues')
    const a = mount(DuesView, { global: { plugins: [router] }, attachTo: document.body })
    await flushPromises()
    expect(a.find('[data-test=totals-empty]').text()).toBe(t.dues.page.totalsEmpty)
    a.unmount()
    vi.mocked(duesApi.totals).mockRejectedValue(new ApiError(400, 'INVALID_PERIOD', 'x'))
    const w = mount(DuesView, { global: { plugins: [router] }, attachTo: document.body })
    await flushPromises()
    expect(w.text()).toContain(t.dues.errors.totalsRange)
  })

  it('lists the paid courses only, each linking to its Aidat tab, and offers them in the filter', async () => {
    const { w } = await openPage()
    const links = w.findAll('[data-test=courses] a')
    expect(links.map((a) => a.text())).toEqual(['Voleybol', 'Yüzme'])
    expect(links[0]!.attributes('href')).toBe('/panel/courses/c1/dues')
    expect(w.find('[data-test=courses]').text()).toContain('Aylık, 1.200 TL')
    expect(w.findAll('[data-test=course] option').map((o) => o.text())).toEqual(['Tüm kurslar', 'Voleybol', 'Yüzme'])
  })

  it('downloads the file of all courses after the KVKK tick', async () => {
    vi.mocked(duesApi.exportAll).mockResolvedValue('kursbul-aidat-2026-12-01.xlsx')
    const { w } = await openPage()
    await w.find('[data-test=export-toggle]').trigger('click')
    expect(w.text()).toContain(t.dues.export.kvkk)
    await w.find('[data-test=export] input[type=checkbox]').setValue(true)
    await w.find('[data-test=export] form').trigger('submit')
    await flushPromises()
    expect(duesApi.exportAll).toHaveBeenCalledWith('p1', { from: '2026-12-01', to: '2026-12-08' })
    expect(w.text()).toContain(t.dues.export.done('kursbul-aidat-2026-12-01.xlsx'))
  })

  it('has no chart and says nothing about receipts', async () => {
    const { w } = await openPage()
    expect(w.find('canvas, svg[role=img]').exists()).toBe(false)
    expect(w.text()).not.toMatch(/makbuz|fatura/i)
  })
})

describe('the aidat history on the student page', () => {
  async function openHistory(path = '/panel/students/s1') {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/panel/students/:id', component: page }, { path: '/panel/courses/:id/dues/:duesId', component: page }],
    })
    await router.push(path)
    await router.isReady()
    const w = mount(StudentDues, { props: { providerId: 'p1', studentId: 's1' }, global: { plugins: [router] }, attachTo: document.body })
    await flushPromises()
    return { w, router }
  }

  it('lists course, period in words, amount, paid-on day and status, each row linking to the record', async () => {
    vi.mocked(duesApi.history).mockResolvedValue(
      pageOf([rec(), rec({ id: 'd9', courseId: 'c2', courseName: 'Piyano', periodStart: '2026-11-01', amount: 800, status: 'CANCELLED', paidOn: '2026-11-02' })]) as never,
    )
    const { w } = await openHistory()
    expect(duesApi.history).toHaveBeenCalledWith('p1', 's1', { page: 0, size: 10 })
    const a = w.find('[data-test=history-d1]')
    expect(a.text()).toContain('Voleybol')
    expect(a.text()).toContain('Aralık 2026')
    expect(a.text()).toContain('1.200 TL')
    expect(a.text()).toContain('Ödeme tarihi 3 Aralık 2026')
    expect(a.text()).toContain('Ödendi')
    expect(a.find('a').attributes('href')).toBe('/panel/courses/c1/dues/d1')
    const b = w.find('[data-test=history-d9]')
    expect(b.text()).toContain('İptal edildi')
    expect(b.classes()).toContain('cancelled')
    expect(b.find('a').attributes('href')).toBe('/panel/courses/c2/dues/d9')
  })

  it('pages the history with the page in the address (0-based for the API)', async () => {
    vi.mocked(duesApi.history).mockResolvedValue(pageOf([rec()], 3) as never)
    const { w } = await openHistory('/panel/students/s1?page=2')
    expect(duesApi.history).toHaveBeenCalledWith('p1', 's1', { page: 1, size: 10 })
    expect(w.find(`nav[aria-label="${t.pager.label}"]`).exists()).toBe(true)
  })

  it('says there is no record yet', async () => {
    vi.mocked(duesApi.history).mockResolvedValue(pageOf([]) as never)
    const { w } = await openHistory()
    expect(w.find('[data-test=dues-empty]').text()).toBe(t.dues.history.empty)
  })
})
