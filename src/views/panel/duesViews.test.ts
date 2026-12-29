import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { courseApi } from '@/api/courses'
import { duesApi } from '@/api/dues'
import { providerApi } from '@/api/providers'
import StudentDues from '@/components/panel/student/StudentDues.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import { setLang, t } from '@/i18n'
import { LIST_SIZE } from '@/pageSize'
import { COURSE_EDITOR } from '@/panel/courseEditor'
import { currentProvider } from '@/panel/currentProvider'
import CourseDuesRecordTab from './course/CourseDuesRecordTab.vue'
import CourseDuesTab from './course/CourseDuesTab.vue'
import DuesWindow from '@/components/panel/dues/DuesWindow.vue'
import DateRangeField from '@/components/ui/DateRangeField.vue'
import DuesView from './DuesView.vue'
import { picker } from './pickerTest'

vi.mock('@/api/providers', () => ({ providerApi: { membership: vi.fn() } }))
vi.mock('@/api/courses', () => ({ courseApi: { list: vi.fn() } }))
vi.mock('@/api/dues', () => ({
  duesApi: {
    course: vi.fn(), students: vi.fn(), records: vi.fn(), record: vi.fn(), bulk: vi.fn(), multiPeriod: vi.fn(), get: vi.fn(), correct: vi.fn(), cancel: vi.fn(), history: vi.fn(),
    totals: vi.fn(), status: vi.fn(), exportCourse: vi.fn(), exportAll: vi.fn(), anyRecord: vi.fn(), reminder: vi.fn(), saveReminder: vi.fn(), removeReminder: vi.fn(), saveWindow: vi.fn(), removeWindow: vi.fn(),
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
const period = (start: string | null, paid: Record<string, unknown> | null = null, end: string | null = null) => ({
  start, end: end ?? (start ? `${start.slice(0, 8)}28` : null), paid: paid ? { duesId: 'd1', amount: 1200, paidOn: '2026-11-03', periodLabel: null, ...paid } : null,
})
/** Twelve months up to December 2026 (October and before paid) and two months ahead: groups of 6, 6 and 2. */
const MONTHS = ['2026-01-01', '2026-02-01', '2026-03-01', '2026-04-01', '2026-05-01', '2026-06-01', '2026-07-01', '2026-08-01', '2026-09-01', '2026-10-01'].map((m, i) => period(m, { duesId: `p${i}` }))
const student = (id: string, over: Record<string, unknown> = {}) => ({
  studentId: id, firstName: `Ad${id}`, lastName: 'Demir', passive: false, amount: 1200, personalAmount: null,
  periods: [...MONTHS, period('2026-11-01'), period('2026-12-01', null, '2026-12-31'), period('2027-01-01'), period('2027-02-01')], ...over,
})
const view = (over: Record<string, unknown> = {}) => ({
  courseId: 'c1', billingPeriod: 'MONTHLY', priceAmount: 1200, currency: 'TRY', today: '2026-12-08', courseFree: false,
  reminder: { enabled: false, startDay: null, endDay: null },
  paymentWindow: { enabled: false, startDate: null, endDate: null },
  students: [
    student('1'), student('2', { amount: 900, personalAmount: 900 }),
    student('3', { firstName: 'Işık', periods: [period('2026-12-01', { duesId: 'd3', paidOn: '2026-12-02' }, '2026-12-31')] }),
  ],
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
      { path: '/panel/membership', component: page },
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
  vi.mocked(duesApi.students).mockResolvedValue(view() as never)
  vi.mocked(duesApi.multiPeriod).mockResolvedValue([] as never)
  vi.mocked(duesApi.anyRecord).mockResolvedValue(true)
})
afterEach(() => {
  vi.useRealTimers()
})

describe('the Aidat tab of a course', () => {
  type W = Awaited<ReturnType<typeof mountTab>>['w']
  const row = (w: W, id: string) => w.get(`[data-test=student-${id}]`)
  const tick = (w: W, id: string, n: number) => row(w, id).findAll('[data-test=period]')[n]!.setValue(true)
  const save = async (w: W) => {
    await w.get('[data-test=save-bar]').trigger('submit')
    await flushPromises()
  }

  it('is a table: a line per student, fixed groups of six months as columns, arrows for the older and the coming ones', async () => {
    const { w } = await mountTab(BASE, CourseDuesTab)
    expect(duesApi.students).toHaveBeenCalledWith('p1', 'c1', null)
    const heads = () => w.findAll('[data-test=entry-table] thead th').map((c) => c.text())
    expect(heads()).toEqual(['Öğrenci', 'Temmuz 2026', 'Ağustos 2026', 'Eylül 2026', 'Ekim 2026', 'Kasım 2026', 'Aralık 2026'])
    const cells = (id: string) => row(w, id).findAll('td').map((c) => c.text())
    expect(cells('1')).toEqual(['Ödendi', 'Ödendi', 'Ödendi', 'Ödendi', 'Ödenmedi', 'Ödenmedi'])
    expect(cells('3')).toEqual(['–', '–', '–', '–', '–', 'Ödendi'])
    expect(row(w, '1').get('[data-test=paid]').attributes('href')).toBe(`${BASE}/p6`)
    expect(row(w, '1').get('[data-test=paid]').attributes('aria-label')).toContain('ödendi')
    await w.get('[data-test=later]').trigger('click')
    expect(heads()).toEqual(['Öğrenci', 'Ocak 2027', 'Şubat 2027']) // the last group holds what is left
    expect(w.get('[data-test=range]').text()).toBe('Ocak 2027 – Şubat 2027')
    expect(cells('1')).toEqual(['Gelecek', 'Gelecek'])
    expect(w.get('[data-test=later]').attributes('disabled')).toBeDefined()
    await w.get('[data-test=earlier]').trigger('click')
    expect(w.get('[data-test=range]').text()).toBe('Temmuz 2026 – Aralık 2026')
    await w.get('[data-test=earlier]').trigger('click')
    expect(heads()[1]).toBe('Ocak 2026')
    expect(w.get('[data-test=earlier]').attributes('disabled')).toBeDefined()
    expect(row(w, '2').text()).toContain('kişisel ücret')
    expect(w.get('[data-test=status]').text()).toBe('Bu dönem: 1 ödendi, 2 ödenmedi')
    expect(w.find('[data-test=save-bar]').exists()).toBe(false)
    expect(w.findComponent(PagerNav).exists()).toBe(true)
    expect(w.text()).not.toContain('·')
  })

  it('"Yalnızca ödenmeyenler" looks at the months on screen; older unpaid ones are counted next to the arrow', async () => {
    const paidLater = student('9', { periods: [period('2026-01-01'), ...MONTHS.slice(1), period('2026-11-01', { duesId: 'a' }), period('2026-12-01', { duesId: 'b' })] })
    vi.mocked(duesApi.students).mockResolvedValue(view({ students: [student('1'), paidLater] }) as never)
    const { w } = await mountTab(BASE, CourseDuesTab)
    expect(w.get('[data-test=earlier-unpaid]').text()).toBe('Önceki dönemlerde 1 ödenmemiş var')
    await w.get('[data-test=only-unpaid]').setValue('unpaid')
    expect(w.findAll('tbody.student').map((r) => r.attributes('data-test'))).toEqual(['student-1'])
    await w.get('[data-test=earlier]').trigger('click')
    expect(w.findAll('tbody.student').map((r) => r.attributes('data-test'))).toEqual(['student-9'])
  })

  it('a student who left the course has a dash after that, and what was paid ahead still shows', async () => {
    // the API sends no periods after the enrolment ended, except recorded ones
    const left = student('8', { periods: [...MONTHS, period('2026-11-01', { duesId: 'n' }), period('2027-01-01', { duesId: 'j' })] })
    vi.mocked(duesApi.students).mockResolvedValue(view({ students: [student('1'), left] }) as never)
    const { w } = await mountTab(BASE, CourseDuesTab)
    const cells = () => row(w, '8').findAll('td').map((c) => c.text())
    expect(cells().slice(-2)).toEqual(['Ödendi', '–'])
    await w.get('[data-test=later]').trigger('click')
    expect(cells()).toEqual(['Ödendi', '–'])
    expect(row(w, '8').find('[data-test=period]').exists()).toBe(false)
  })

  it('YEARLY puts each student under the year their own twelve months start in', async () => {
    vi.mocked(duesApi.students).mockResolvedValue(view({ billingPeriod: 'YEARLY', students: [
      student('1', { periods: [period('2026-04-01', null, '2027-03-31')] }), student('2', { periods: [period('2026-09-01', { duesId: 'y' }, '2027-08-31')] }),
    ] }) as never)
    const { w } = await mountTab(BASE, CourseDuesTab, { billingPeriod: 'YEARLY' })
    expect(w.findAll('[data-test=entry-table] thead th').map((c) => c.text())).toEqual(['Öğrenci', '2026'])
    expect(row(w, '1').text()).toContain('Nisan 2026 - Mart 2027')
    expect(row(w, '2').text()).toContain('Ödendi')
  })

  it('saves several students and periods together, with a note, and leaves an unchanged amount out', async () => {
    const { w } = await mountTab(BASE, CourseDuesTab)
    await tick(w, '1', 0)
    await tick(w, '1', 1)
    await tick(w, '2', 1)
    expect(w.get('[data-test=selected]').text()).toBe('2 öğrenci, 3 dönem, toplam 3.300 TL')
    await row(w, '1').get('[data-test=note]').setValue('  elden verdi ')
    await row(w, '2').get('[data-test=amount]').setValue('850,50')
    picker(row(w, '1'), '[data-test=paid-on]').set('2026-12-05') // each student has their own day; the other one stays on today
    await save(w)
    expect(duesApi.multiPeriod).toHaveBeenCalledTimes(2)
    expect(duesApi.multiPeriod).toHaveBeenCalledWith('p1', 'c1', { studentId: '1', periods: ['2026-11-01', '2026-12-01'], paidOn: '2026-12-05', note: 'elden verdi' })
    expect(duesApi.multiPeriod).toHaveBeenCalledWith('p1', 'c1', { studentId: '2', periods: ['2026-12-01'], amount: 850.5, paidOn: '2026-12-08', note: undefined })
    expect(w.text()).toContain('2 öğrencinin 3 dönemlik ödemesi kaydedildi.')
    expect(duesApi.students).toHaveBeenCalledTimes(2) // the list is read again
    expect(w.find('[data-test=save-bar]').exists()).toBe(false)
  })

  it('one student alone can be ticked and saved; the payment date is asked in that row only', async () => {
    const { w } = await mountTab(BASE, CourseDuesTab)
    await tick(w, '2', 1)
    expect(w.findAll('[data-test=paid-on]')).toHaveLength(1)
    expect(row(w, '2').find('[data-test=paid-on]').exists()).toBe(true)
    await save(w)
    expect(duesApi.multiPeriod).toHaveBeenCalledTimes(1)
    expect(duesApi.multiPeriod).toHaveBeenCalledWith('p1', 'c1', { studentId: '2', periods: ['2026-12-01'], paidOn: '2026-12-08', note: undefined })
  })

  it('"Hepsini seç" ticks the unpaid periods on screen, never the coming ones, and clears them again', async () => {
    const { w } = await mountTab(BASE, CourseDuesTab)
    await w.get('[data-test=select-all]').setValue(true)
    expect(w.get('[data-test=selected]').text()).toContain('2 öğrenci, 4 dönem') // November and December of two students
    expect(row(w, '1').text()).toContain(t.dues.entry.noteEach)
    await w.get('[data-test=select-all]').setValue(false)
    expect(w.find('[data-test=save-bar]').exists()).toBe(false)
    await w.get('[data-test=later]').trigger('click')
    expect(w.get<HTMLInputElement>('[data-test=select-all]').element.disabled).toBe(true) // only coming months
  })

  it('"Hepsini seç" stays on this page of the list and says so', async () => {
    vi.mocked(duesApi.students).mockResolvedValue(view({ students: Array.from({ length: 25 }, (_, i) => student(String(i + 10))) }) as never)
    const { w } = await mountTab(BASE, CourseDuesTab)
    expect(w.get('label.all').text()).toBe('Bu sayfadakileri seç')
    await w.get('[data-test=select-all]').setValue(true)
    expect(w.get('[data-test=selected]').text()).toContain('20 öğrenci, 40 dönem')
  })

  it('refuses a bad amount or a day after today before asking the API', async () => {
    const { w } = await mountTab(BASE, CourseDuesTab)
    await tick(w, '1', 1)
    await row(w, '1').get('[data-test=amount]').setValue('abc')
    picker(w, '[data-test=paid-on]').set('2026-12-09')
    await save(w)
    expect(w.text()).toContain(t.dues.fields.amountInvalid)
    expect(w.text()).toContain(t.dues.fields.paidOnFuture)
    expect(duesApi.multiPeriod).not.toHaveBeenCalled()
  })

  it('keeps a student that could not be saved ticked, with the reason, and saves the others', async () => {
    vi.mocked(duesApi.multiPeriod).mockRejectedValueOnce(new ApiError(400, 'STUDENT_NOT_ENROLLED', 'server text'))
    const { w } = await mountTab(BASE, CourseDuesTab)
    await tick(w, '1', 1)
    await tick(w, '2', 1)
    await save(w)
    expect(duesApi.multiPeriod).toHaveBeenCalledTimes(2)
    expect(row(w, '1').get('[data-test=row-error]').text()).toBe(t.dues.errors.notEnrolled)
    expect(w.get('[data-test=selected]').text()).toContain('1 öğrenci, 1 dönem')
    expect(w.text()).toContain(t.dues.entry.someFailed(1))
    expect(w.text()).not.toContain('server text')
  })

  it('stops at an error that is not about the student, and says it in words', async () => {
    vi.mocked(duesApi.multiPeriod).mockRejectedValue(new ApiError(403, 'PLAN_FEATURE_NOT_INCLUDED', 'server text'))
    const { w } = await mountTab(BASE, CourseDuesTab)
    await tick(w, '1', 1)
    await tick(w, '2', 1)
    await save(w)
    expect(duesApi.multiPeriod).toHaveBeenCalledTimes(1)
    expect(w.text()).toContain('Profesyonel')
    expect(w.get('[data-test=selected]').text()).toContain('2 öğrenci')
  })

  it('a period somebody else saved meanwhile is no longer ticked after the reload', async () => {
    vi.mocked(duesApi.multiPeriod).mockRejectedValue(new ApiError(409, 'DUES_ALREADY_RECORDED', 'x'))
    const { w } = await mountTab(BASE, CourseDuesTab)
    await tick(w, '1', 1)
    vi.mocked(duesApi.students).mockResolvedValue(view({ students: [student('1', { periods: [period('2026-12-01', {}, '2026-12-31')] })] }) as never)
    await save(w)
    expect(w.find('[data-test=save-bar]').exists()).toBe(false)
    expect(row(w, '1').find('[data-test=period]').exists()).toBe(false)
  })

  it('"Yalnızca ödenmeyenler" and the search narrow the list; ?student= puts that student first', async () => {
    const { w } = await mountTab(`${BASE}?student=2`, CourseDuesTab)
    const ids = () => w.findAll('tbody.student').map((r) => r.attributes('data-test'))
    expect(ids()).toEqual(['student-2', 'student-1', 'student-3'])
    expect(row(w, '2').classes()).toContain('highlighted')
    await w.get('[data-test=only-unpaid]').setValue('unpaid')
    expect(ids()).toEqual(['student-2', 'student-1'])
    await w.get('[data-test=only-unpaid]').setValue('')
    await w.get('#dues-entry-q').setValue('IŞIK')
    await w.get('form[role=search]').trigger('submit')
    expect(ids()).toEqual(['student-3'])
  })

  it('pages a long list and keeps what is ticked on another page', async () => {
    vi.mocked(duesApi.students).mockResolvedValue(view({ students: Array.from({ length: LIST_SIZE + 1 }, (_, i) => student(String(i + 1))) }) as never)
    const { w } = await mountTab(BASE, CourseDuesTab)
    expect(w.findAll('tbody.student')).toHaveLength(LIST_SIZE)
    await tick(w, '1', 1)
    w.findComponent(PagerNav).vm.$emit('update:page', 2)
    await flushPromises()
    expect(w.findAll('tbody.student')).toHaveLength(1)
    expect(w.get('[data-test=selected]').text()).toContain('1 öğrenci')
  })

  it('PER_TERM asks for the first and last month and sends whole months; they are in the address', async () => {
    vi.mocked(duesApi.students).mockResolvedValue(view({ billingPeriod: 'PER_TERM', students: [student('1', { periods: [period('2026-09-01', null, '2027-01-31')] })] }) as never)
    const { w, router } = await mountTab(`${BASE}?period=2026-09-14&end=2027-01-31`, CourseDuesTab, { billingPeriod: 'PER_TERM' })
    expect(duesApi.students).toHaveBeenCalledWith('p1', 'c1', '2026-09-01', '2027-01-31')
    expect(w.get('[data-test=entry-table] thead').text()).toContain('Eylül 2026 – Ocak 2027')
    await tick(w, '1', 0)
    await save(w)
    expect(duesApi.multiPeriod).toHaveBeenCalledWith('p1', 'c1', expect.objectContaining({ periods: ['2026-09-01'], periodEnds: ['2027-01-31'] }))
    await w.get('[data-test=term-start]').setValue('2026-10-01') // the term keeps its length
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ period: '2026-10-01', end: '2027-02-28' })
    expect(duesApi.students).toHaveBeenLastCalledWith('p1', 'c1', '2026-10-01', '2027-02-28')
    await w.get('[data-test=term-end]').setValue('2026-10-31')
    await flushPromises()
    expect(duesApi.students).toHaveBeenLastCalledWith('p1', 'c1', '2026-10-01', '2026-10-31')
  })

  it('PER_TERM: the two months are the 2nd and 3rd filter, say what they are, and stay when nothing matches', async () => {
    vi.mocked(duesApi.students).mockResolvedValue(view({ billingPeriod: 'PER_TERM', students: [student('1', { periods: [period('2026-09-01', null, '2027-01-31')] })] }) as never)
    const { w } = await mountTab(`${BASE}?period=2026-09-01&end=2027-01-31`, CourseDuesTab, { billingPeriod: 'PER_TERM' })
    const line = () => w.get('[data-test=entry] .list-filters').findAll('select').map((s) => s.attributes('data-test') ?? s.attributes('id'))
    expect(line().slice(0, 3)).toEqual(['only-unpaid', 'term-start', 'term-end'])
    expect(line()).toHaveLength(4) // Sırala last
    const start = w.get('[data-test=term-start]')
    expect((start.element as HTMLSelectElement).selectedOptions[0]!.text).toBe('Başlangıç: Eylül 2026')
    expect(w.get(`label[for=${start.attributes('id')}]`).text()).toBe('Başlangıç ayı')
    expect(w.find('[data-test=clear-filters]').exists()).toBe(false) // a term is always chosen, so it is nothing to clear
    await w.get('#dues-entry-q').setValue('zzz')
    await w.get('form[role=search]').trigger('submit')
    expect(w.find('[data-test=empty]').exists()).toBe(true)
    expect(w.find('[data-test=term-end]').exists()).toBe(true)
  })

  it('another month keeps the tools on screen while the table loads', async () => {
    const answer = view({ billingPeriod: 'PER_TERM', students: [student('1', { periods: [period('2026-09-01', null, '2026-09-30')] })] }) as never
    vi.mocked(duesApi.students).mockResolvedValue(answer)
    const { w } = await mountTab(`${BASE}?period=2026-09-01&end=2026-09-30`, CourseDuesTab, { billingPeriod: 'PER_TERM' })
    let finish = (_: never): void => {}
    vi.mocked(duesApi.students).mockReturnValue(new Promise<never>((r) => (finish = r)) as never)
    await w.get('[data-test=term-start]').setValue('2026-10-01')
    await flushPromises()
    expect(w.find('[data-test=term-start]').exists()).toBe(true)
    expect(w.find('[data-test=entry-table]').exists()).toBe(false)
    finish(answer)
    await flushPromises()
    expect(w.find('[data-test=entry-table]').exists()).toBe(true)
  })

  it.each([['PER_TERM', 'term-start'], ['PER_SESSION', 'period-date']])('%s without a student shows no period, unless one is in the address', async (billingPeriod, control) => {
    vi.mocked(duesApi.students).mockResolvedValue(view({ billingPeriod, students: [] } as never) as never)
    const { w } = await mountTab(BASE, CourseDuesTab, { billingPeriod } as never)
    expect(w.text()).toContain(t.dues.entry.emptyTitle)
    expect(w.find('.list-tools').exists()).toBe(false)
    w.unmount()
    const { w: chosen } = await mountTab(`${BASE}?period=2026-09-01`, CourseDuesTab, { billingPeriod } as never)
    expect(chosen.find(`.list-filters [data-test=${control}]`).exists()).toBe(true)
    expect(chosen.text()).toContain(t.dues.entry.emptyTitle)
  })

  it('PER_TERM opens on the term that is running, when payments were entered for it', async () => {
    const paid = { duesId: 'd1', amount: 500, paidOn: '2026-10-01', periodLabel: null }
    vi.mocked(duesApi.students).mockResolvedValue(view({ billingPeriod: 'PER_TERM', students: [student('1', { periods: [period('2026-10-01', paid as never, '2026-12-31')] })] }) as never)
    const { router } = await mountTab(BASE, CourseDuesTab, { billingPeriod: 'PER_TERM' })
    expect(router.currentRoute.value.query).toEqual({ period: '2026-10-01', end: '2026-12-31' })
  })

  it('PER_SESSION asks for the lesson date', async () => {
    vi.mocked(duesApi.students).mockResolvedValue(view({ billingPeriod: 'PER_SESSION', students: [student('1', { periods: [period('2026-09-14', null, '2026-09-14')] })] }) as never)
    const { w, router } = await mountTab(`${BASE}?period=2026-09-14`, CourseDuesTab, { billingPeriod: 'PER_SESSION' })
    const day = w.get('.list-filters [data-test=period-date]')
    expect(day.text()).toBe('Ders: 14 Eylül 2026')
    expect(w.get('label[for=dues-lesson]').text()).toBe('Ders tarihi')
    picker(w, '[data-test=period-date]').set('2026-10-05')
    await flushPromises()
    expect(router.currentRoute.value.query.period).toBe('2026-10-05')
  })

  it('ONE_TIME has one column and no period in the request', async () => {
    vi.mocked(duesApi.students).mockResolvedValue(view({ billingPeriod: 'ONE_TIME', students: [student('1', { periods: [period(null)] })] }) as never)
    const { w } = await mountTab(BASE, CourseDuesTab, { billingPeriod: 'ONE_TIME' })
    expect(w.get('[data-test=entry-table] thead').text()).toContain('Tek seferlik')
    for (const id of ['term-start', 'term-end', 'period-date']) expect(w.find(`[data-test=${id}]`).exists()).toBe(false)
    await tick(w, '1', 0)
    await save(w)
    expect(duesApi.record).toHaveBeenCalledWith('p1', 'c1', { studentId: '1', paidOn: '2026-12-08', note: undefined })
  })

  it('a course that became free lists its old payments and offers nothing to save', async () => {
    vi.mocked(duesApi.students).mockResolvedValue(view({ billingPeriod: null, courseFree: true, students: [] }) as never)
    vi.mocked(duesApi.course).mockResolvedValue({ records: [rec(), rec({ id: 'd2', status: 'CANCELLED' })] } as never)
    const { w } = await mountTab(BASE, CourseDuesTab, { free: true, priceAmount: null, billingPeriod: null })
    expect(w.find('[data-test=free]').exists()).toBe(true)
    expect(w.get('[data-test=record-d1]').text()).toContain('Aralık 2026')
    expect(w.get('[data-test=record-d2]').classes()).toContain('cancelled')
    expect(w.find('[data-test=entry]').exists()).toBe(false)
    vi.mocked(duesApi.course).mockResolvedValue({ records: [] } as never)
    const none = await mountTab(BASE, CourseDuesTab, { free: true, priceAmount: null, billingPeriod: null })
    expect(none.w.get('[data-test=free-none]').text()).toBe(t.dues.free.noRecords)
  })

  it('without DUES nothing can be ticked, the periods stay readable and the Excel button stays', async () => {
    plan(false)
    const { w } = await mountTab(BASE, CourseDuesTab)
    expect(w.find('[data-test=plan-notice]').exists()).toBe(true)
    expect(w.find('[data-test=period]').exists()).toBe(false)
    expect(w.find('[data-test=select-all]').exists()).toBe(false)
    expect(row(w, '1').get('[data-test=unpaid-text]').text()).toBe('Ödenmedi')
    expect(w.find('[data-test=export-toggle]').exists()).toBe(true)
  })

  describe('Excel', () => {
    it('is off while the course has no payment, and on again after the first one', async () => {
      vi.mocked(duesApi.anyRecord).mockResolvedValue(false)
      const { w } = await mountTab(BASE, CourseDuesTab)
      expect(w.find('[data-test=export-toggle]').attributes('disabled')).toBeDefined()
      expect(duesApi.anyRecord).toHaveBeenCalledWith('p1', 'c1')
      vi.mocked(duesApi.anyRecord).mockResolvedValue(true)
      vi.mocked(duesApi.students).mockResolvedValue(view() as never) // the list is read again after the save
      await tick(w, '1', 0)
      await save(w)
      expect(w.find('[data-test=export-toggle]').attributes('disabled')).toBeUndefined()
    })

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
    vi.mocked(duesApi.students).mockRejectedValue(new ApiError(500, 'INTERNAL', 'x'))
    const { w } = await mountTab(BASE, CourseDuesTab)
    expect(w.find('[data-test=entry]').exists()).toBe(false)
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
    expect(w.text()).toContain('Aralığın ilk günü öğrencilere, son günü de yalnızca ödemesi girilmemiş olanlara hatırlatma gönderilir.')
    await w.find('[data-test=reminder-switch]').trigger('click')
    expect((w.find('[data-test=reminder-start]').element as HTMLSelectElement).value).toBe('1')
    expect((w.find('[data-test=reminder-end]').element as HTMLSelectElement).value).toBe('5')
    expect(w.findAll('[data-test=reminder-start] option')).toHaveLength(31)
    expect(w.get('[data-test=reminder-switch]').attributes('aria-checked')).toBe('true')
    expect(duesApi.saveReminder).not.toHaveBeenCalled() // nothing is saved until Kaydet
  })

  it('is hidden for a yearly, a per-term, a one-time and a free course', async () => {
    for (const billingPeriod of ['YEARLY', 'PER_TERM', 'PER_SESSION', 'ONE_TIME']) {
      vi.mocked(duesApi.students).mockResolvedValue(view({ billingPeriod }) as never)
      const { w } = await mountTab(BASE, CourseDuesTab, { billingPeriod })
      expect(w.find('[data-test=reminder]').exists(), billingPeriod).toBe(false)
      w.unmount()
    }
    vi.mocked(duesApi.students).mockResolvedValue(view({ courseFree: true, billingPeriod: null }) as never)
    vi.mocked(duesApi.course).mockResolvedValue({ records: [] } as never)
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
    vi.mocked(duesApi.students).mockResolvedValue(view({ reminder: { enabled: true, startDay: 2, endDay: 9 } }) as never)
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
    vi.mocked(duesApi.students).mockResolvedValue(view({ reminder: on }) as never)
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
    expect(w.find('[data-test=different]').text()).toContain('Ödeme girilirken ücret 1.200 TL idi.')
    expect(rows(w)).toContain('3 Aralık 2026')
    expect(rows(w)).toContain('elden')
    expect(rows(w)).toContain('Ödendi')
    expect(rows(w)).toContain('Ece Hoca')
    expect(w.find('[data-test=back]').attributes('href')).toBe(`${BASE}?student=s1`)
    expect(w.text()).not.toMatch(/makbuz|fatura/i)
  })

  it('says a one-time record as "Tek seferlik"', async () => {
    const { w } = await open({ billingPeriod: 'ONE_TIME', periodStart: null, periodEnd: null })
    expect(w.find('[data-test=period]').text()).toBe('Tek seferlik')
    expect(w.find('[data-test=back]').attributes('href')).toBe(`${BASE}?student=s1`)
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
    expect(dialog.text()).toContain('Ödeme iptal edilir; geçmişte görünmeye devam eder.')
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

describe('the payment dates of a one-time course', () => {
  const none = { enabled: false, startDate: null, endDate: null }
  const set = { enabled: true, startDate: '2026-12-01', endDate: '2026-12-15' }
  const open = (value: unknown, canWrite = true) =>
    mount(DuesWindow, { props: { providerId: 'p1', courseId: 'c1', value: value as never, canWrite }, attachTo: document.body })

  it('saves the range after Kaydet, and asks for both dates first', async () => {
    vi.mocked(duesApi.saveWindow).mockResolvedValue(set as never)
    const w = open(none)
    expect(w.find('form').exists()).toBe(false)
    await w.get('[data-test=window-switch]').trigger('click')
    await w.get('form').trigger('submit')
    expect(w.get('[data-test=window-error]').text()).toBe(t.dues.window.required)
    expect(duesApi.saveWindow).not.toHaveBeenCalled()
    w.getComponent(DateRangeField).vm.$emit('update:modelValue', { from: '2026-12-01', to: '2026-12-15' })
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(duesApi.saveWindow).toHaveBeenCalledWith('p1', 'c1', { startDate: '2026-12-01', endDate: '2026-12-15' })
    expect(w.emitted('changed')).toEqual([[set]])
  })

  it('removes the dates with the switch', async () => {
    vi.mocked(duesApi.removeWindow).mockResolvedValue(undefined as never)
    const w = open(set)
    await w.get('[data-test=window-switch]').trigger('click')
    await flushPromises()
    expect(duesApi.removeWindow).toHaveBeenCalledWith('p1', 'c1')
    expect(w.emitted('changed')).toEqual([[none]])
  })

  it('only says the dates without write access', () => {
    const w = open(set, false)
    expect(w.find('form').exists()).toBe(false)
    expect(w.get('[data-test=window-state]').text()).toBe('1 Aralık 2026 – 15 Aralık 2026')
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
    overdue: true, dueOn: null, late: false, amount: 1200, ...over,
  })
  const courses = [
    { id: 'c1', name: 'Voleybol', free: false, billingPeriod: 'MONTHLY', priceAmount: 1200 },
    { id: 'c2', name: 'Açık Atölye', free: true, billingPeriod: null, priceAmount: null },
    { id: 'c3', name: 'Yüzme', free: false, billingPeriod: 'YEARLY', priceAmount: 9000 },
  ]
  async function openPage(path = '/panel/dues', list = courses, status?: Record<string, unknown>) {
    vi.mocked(duesApi.totals).mockResolvedValue(totals() as never)
    vi.mocked(duesApi.status).mockResolvedValue({ ...pageOf([statusRow(), statusRow({ studentId: 's2', firstName: 'Can', lastName: 'Kaya', enrolmentId: 'e2' })]), overdueStudentCount: 2, overdueAmount: 2400, currency: 'TRY' } as never)
    if (status) vi.mocked(duesApi.status).mockResolvedValue({ currency: 'TRY', ...status } as never)
    vi.mocked(duesApi.records).mockResolvedValue({ ...pageOf([rec({ paidLate: false }), rec({ id: 'd2', periodStart: '2026-11-01', paidLate: true }), rec({ id: 'd3', billingPeriod: 'PER_TERM', paidLate: null })]), totalAmount: 2400, currency: 'TRY' } as never)
    vi.mocked(courseApi.list).mockResolvedValue(pageOf(list) as never)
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

  it('opens on the students whose period of today is not paid, with the sums of the API, and only shows', async () => {
    const { w } = await openPage()
    expect(duesApi.status).toHaveBeenCalledWith('p1', { courseId: undefined, q: undefined, page: 0, size: LIST_SIZE, overdueOnly: true, sort: 'PAID_UNTIL_ASC' })
    expect(w.get('[data-test=sums]').text()).toContain('2.400 TL')
    const first = w.get('[data-test=unpaid-row]')
    expect(first.text()).toContain('Ayşe Yılmaz')
    expect(first.text()).toContain('Aralık 2026')
    expect(first.text()).toContain('Kasım 2026')
    expect(first.get('[data-test=enter-row]').attributes('href')).toBe('/panel/courses/c1/dues?student=s1')
    expect(w.find('form:not([role=search])').exists()).toBe(false)
    expect(w.find('[data-test=open-ended]').exists()).toBe(false)
    expect(w.get('[data-test=info]').text()).toBe(t.dues.page.info)
    expect(w.find('[data-test=range]').exists()).toBe(false)
    expect(w.get('.table-frame').element.compareDocumentPosition(w.get('[data-test=sums]').element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy() // under the table
  })

  it('a per-lesson student shows the first unpaid lesson, how many more there are, and the whole open amount', async () => {
    const lessons = (n: number) => ({ ...pageOf([statusRow({ billingPeriod: 'PER_SESSION', currentPeriodStart: null, currentPeriodEnd: null, amount: 20, unpaidLessons: n, unpaidSince: '2026-12-06', openAmount: 20 * n })]), overdueStudentCount: 1, overdueAmount: 20 * n })
    const { w } = await openPage(undefined, undefined, lessons(3))
    expect(w.get('[data-test=unpaid-row] .pill').text()).toBe('06.12.2026 dersi')
    expect(w.get('[data-test=more-lessons]').text()).toBe('ve 2 ders daha')
    expect(w.text()).toContain('3 × ')
    w.unmount()
    const { w: single } = await openPage(undefined, undefined, lessons(1))
    expect(single.get('[data-test=unpaid-row] .pill').text()).toBe('06.12.2026 dersi')
    expect(single.find('[data-test=more-lessons]').exists()).toBe(false)
  })

  it('an empty list has only the choice of the list; a search that finds nothing keeps the tools', async () => {
    const none = { ...pageOf([]), overdueStudentCount: 0, overdueAmount: 0 }
    const { w } = await openPage(undefined, undefined, none)
    expect(w.find('#dues-list').exists()).toBe(true)
    for (const id of ['#dues-course', '#dues-sort', '#dues-q']) expect(w.find(id).exists()).toBe(false)
    w.unmount()
    const { w: searched } = await openPage('/panel/dues?q=ada', undefined, none)
    expect(searched.find('#dues-q').exists()).toBe(true)
  })

  it('lists per-term and one-time students too, with only the period, no due day beside it', async () => {
    const list = [{ id: 'c4', name: 'Resim', free: false, billingPeriod: 'PER_TERM', priceAmount: 500 }]
    const { w, router } = await openPage('/panel/dues', list as never)
    expect(w.find('[data-test=open-ended]').exists()).toBe(false) // only a per-lesson course has nobody to list
    vi.mocked(duesApi.status).mockResolvedValue({
      ...pageOf([
        statusRow({ billingPeriod: 'PER_TERM', currentPeriodStart: null, lastPaidPeriodStart: null }),
        statusRow({ billingPeriod: 'ONE_TIME', currentPeriodStart: null, enrolmentId: 'e3', dueOn: '2026-12-05', late: true }),
        statusRow({ billingPeriod: 'ONE_TIME', currentPeriodStart: null, enrolmentId: 'e4', dueOn: '2026-12-20' }),
      ]), overdueStudentCount: 1, overdueAmount: 3600, currency: 'TRY',
    } as never)
    await router.push('/panel/dues?sort=NAME_ASC')
    await flushPromises()
    const rows = w.findAll('[data-test=unpaid-row]')
    expect(rows[0]!.text()).toContain('Dönemlik')
    expect(rows[1]!.findAll('td')[2]!.text()).toBe('Tek seferlik')
    expect(w.text()).not.toMatch(/Gecikti|Son gün/)
  })

  it('"Aidat gir" at the top asks for the course, and goes straight there when there is only one', async () => {
    const { w } = await openPage()
    await w.get('[data-test=enter]').trigger('click')
    expect(w.findAll('[data-test=choose-course]').map((a) => a.attributes('href'))).toEqual(['/panel/courses/c1/dues', '/panel/courses/c3/dues'])
    const single = await openPage('/panel/dues', [courses[0]!])
    await single.w.get('[data-test=enter]').trigger('click')
    await flushPromises()
    expect(single.router.currentRoute.value.fullPath).toBe('/panel/courses/c1/dues')
  })

  it('"Ödemeler" lists every payment, says in a column whether each was on time, and filters through the address', async () => {
    const { w, router } = await openPage('/panel/dues?q=ay&sort=NAME_ASC')
    expect(w.findAll('[data-test=list] option').map((o) => o.text())).toEqual(['Ödenmeyenler', 'Ödemeler'])
    await w.get('[data-test=list]').setValue('payments')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ tab: 'payments', q: 'ay' }) // the search stays, the sort belongs to one list
    expect(duesApi.records).toHaveBeenCalledWith('p1', expect.objectContaining({ page: 0, size: LIST_SIZE, sort: 'PAID_ON_DESC' }))
    const rows = w.findAll('[data-test=payment-row]')
    expect(rows[0]!.text()).toContain('3 Aralık 2026')
    expect(rows.map((r) => r.get('[data-test=timing]').text())).toEqual(['Zamanında', 'Geç', '–'])
    w.getComponent(DateRangeField).vm.$emit('update:modelValue', { from: '2026-11-01', to: '2026-11-30' })
    await flushPromises()
    expect(duesApi.records).toHaveBeenLastCalledWith('p1', expect.objectContaining({ from: '2026-11-01', to: '2026-11-30' }))
    await w.get('[data-test=sort]').setValue('AMOUNT_DESC')
    await flushPromises()
    await w.get('[data-test=course]').setValue('c3')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ tab: 'payments', q: 'ay', course: 'c3', from: '2026-11-01', to: '2026-11-30', sort: 'AMOUNT_DESC' })
    await w.get('[data-test=clear-filters]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ tab: 'payments', sort: 'AMOUNT_DESC' })
  })

  it('leaves out a date in the address that is no date or a range the wrong way round', async () => {
    await openPage('/panel/dues?tab=payments&from=2026-13-01&to=2026-12-05')
    expect(duesApi.records).toHaveBeenCalledWith('p1', expect.objectContaining({ from: undefined, to: '2026-12-05', size: LIST_SIZE }))
    vi.mocked(duesApi.records).mockClear()
    await openPage('/panel/dues?tab=payments&from=2026-12-05&to=2026-12-01')
    expect(duesApi.records).toHaveBeenCalledWith('p1', expect.objectContaining({ from: undefined, to: undefined, size: LIST_SIZE }))
  })

  it('without DUES it shows the lists but no "Aidat gir"', async () => {
    plan(false)
    const { w } = await openPage()
    expect(w.find('[data-test=enter]').exists()).toBe(false)
    expect(w.find('[data-test=enter-row]').exists()).toBe(false)
    expect(w.find('[data-test=unpaid-row]').exists()).toBe(true)
  })

  it('the download is off without any payment, and stays on when that is not known', async () => {
    vi.mocked(duesApi.anyRecord).mockResolvedValue(false)
    const { w } = await openPage()
    expect(w.find('[data-test=export-toggle]').attributes('disabled')).toBeDefined()
    vi.mocked(duesApi.anyRecord).mockRejectedValue(new Error('x'))
    const { w: unknown } = await openPage()
    expect(unknown.find('[data-test=export-toggle]').attributes('disabled')).toBeUndefined()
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
