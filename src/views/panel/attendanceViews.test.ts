import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { attendanceApi } from '@/api/attendance'
import { ApiError, setAuthHandlers } from '@/api/client'
import { providerApi } from '@/api/providers'
import { setLang, t } from '@/i18n'
import { COURSE_EDITOR } from '@/panel/courseEditor'
import { currentProvider } from '@/panel/currentProvider'
import CourseAttendanceFormTab from './course/CourseAttendanceFormTab.vue'
import CourseAttendanceTab from './course/CourseAttendanceTab.vue'

vi.mock('@/api/providers', () => ({ providerApi: { membership: vi.fn() } }))

setLang('tr')

// jsdom has no modal dialog: a minimal stand-in so ConfirmDialog can open
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
}

const page = { template: '<div />' }
const BASE = '/panel/courses/c1/attendance'
/** Tuesday 10 March 2026, 15:00 in Turkey. */
const NOW = new Date('2026-03-10T12:00:00Z')

function setProvider(role: 'OWNER' | 'STAFF' = 'OWNER') {
  currentProvider.state.providers = [{ id: 'p1', name: 'Demo', myRole: role }]
  currentProvider.state.selectedId = 'p1'
}
function plan(included: boolean, enforce = true) {
  vi.mocked(providerApi.membership).mockResolvedValue({
    enforce,
    entitlements: [{ key: 'ATTENDANCE', enabled: included, limit: null, used: null }],
  } as never)
}

const pageOf = <T>(items: T[], totalPages = 1) => ({ items, page: 0, size: 20, totalElements: items.length, totalPages })
const summary = (over: Record<string, unknown> = {}) => ({
  id: 'a1', courseId: 'c1', heldAt: '2026-03-09T15:00:00Z', heldDate: '2026-03-09', heldTime: '18:00:00', presentCount: 12, absentCount: 3,
  createdByName: 'Ece Hoca', updatedByName: 'Ece Hoca', createdAt: '2026-03-09T16:00:00Z', updatedAt: '2026-03-09T16:00:00Z', ...over,
})
const entry = (id: string, over: Record<string, unknown> = {}) => ({
  studentId: id, firstName: `Ad${id}`, lastName: 'Yılmaz', passive: false, present: true, note: null, ...over,
})
const session = (over: Record<string, unknown> = {}) => ({
  ...summary({ id: 's1' }), heldAt: '2026-03-10T12:30:00Z', heldDate: '2026-03-10', heldTime: '15:30:00', version: 4, presentCount: 1, absentCount: 1,
  entries: [entry('1'), entry('2', { present: false, note: 'hasta' })], ...over,
})
const rosterOf = (...ids: string[]) => ({
  date: '2026-03-10',
  students: ids.map((id) => ({ id, firstName: `Ad${id}`, lastName: 'Yılmaz', passive: id === 'p' })),
})

type Mounted = Awaited<ReturnType<typeof mountTab>>
async function mountTab(path: string, view: object, courseOver: Record<string, unknown> = {}) {
  const editor = { course: ref({ id: 'c1', name: 'Voleybol', status: 'PUBLISHED', scheduleSlots: [], ...courseOver }) }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: BASE, component: page },
      { path: `${BASE}/new`, component: page },
      { path: `${BASE}/:sessionId`, component: page },
      { path: '/panel/courses/c1/members', component: page },
      { path: '/panel/provider/membership', component: page },
    ],
  })
  await router.push(path)
  await router.isReady()
  const w = mount(view, { global: { plugins: [router], provide: { [COURSE_EDITOR as symbol]: editor } }, attachTo: document.body })
  await flushPromises()
  return { w, router }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  setProvider('OWNER')
  plan(true)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('the Yoklama list', () => {
  const spyList = (items: unknown[], totalPages = 1) => vi.spyOn(attendanceApi, 'list').mockResolvedValue(pageOf(items, totalPages) as never)

  it('shows the date in Turkish, the time, who came and who did not, and who made it', async () => {
    const list = spyList([summary(), summary({ id: 'a2', heldDate: '2026-03-02', heldTime: '18:00:15', createdByName: null, updatedByName: null })])
    const { w } = await mountTab(BASE, CourseAttendanceTab)
    expect(list).toHaveBeenCalledWith('p1', 'c1', { from: '', to: '', page: 0, size: 20 })
    const first = w.find('[data-test=session-a1]')
    expect(first.find('a').text()).toBe('9 Mart 2026 18:00')
    expect(first.find('a').attributes('href')).toBe(`${BASE}/a1`)
    expect(first.text()).toContain('Gelen 12')
    expect(first.text()).toContain('Gelmeyen 3')
    expect(first.text()).not.toContain('·')
    expect(first.text()).toContain(t.attendance.list.createdBy('Ece Hoca'))
    expect(first.text()).not.toContain(t.attendance.list.updatedBy('Ece Hoca')) // never edited
    const second = w.find('[data-test=session-a2]')
    expect(second.find('a').text()).toBe('2 Mart 2026 18:00:15') // seconds only when they are not zero
    expect(second.text()).toContain(t.attendance.list.createdBy(t.attendance.list.deletedAccount))
  })

  it('names the editor when the yoklama was corrected later', async () => {
    spyList([summary({ updatedByName: 'Can Hoca', updatedAt: '2026-03-09T17:30:00Z' })])
    const { w } = await mountTab(BASE, CourseAttendanceTab)
    expect(w.find('[data-test=session-a1]').text()).toContain(t.attendance.list.updatedBy('Can Hoca'))
  })

  it('keeps the page and the date range in the address and asks the API for them', async () => {
    const list = spyList([summary()], 3)
    const { w } = await mountTab(`${BASE}?from=2026-03-01&to=2026-03-31&page=2`, CourseAttendanceTab)
    expect(list).toHaveBeenCalledWith('p1', 'c1', { from: '2026-03-01', to: '2026-03-31', page: 1, size: 20 })
    expect(w.find<HTMLInputElement>('input[type=date]').element.value).toBe('2026-03-01')
    expect(w.find(`nav[aria-label="${t.pager.label}"]`).exists()).toBe(true)
  })

  it('applies a date range to the address, refuses one that runs backwards', async () => {
    spyList([summary()])
    const { w, router } = await mountTab(BASE, CourseAttendanceTab)
    const [from, to] = w.findAll<HTMLInputElement>('input[type=date]')
    await from!.setValue('2026-03-20')
    await to!.setValue('2026-03-10')
    await w.find('form[role=search]').trigger('submit')
    expect(w.text()).toContain(t.attendance.list.rangeOrder)
    expect(router.currentRoute.value.query).toEqual({})
    await to!.setValue('2026-03-25')
    await w.find('form[role=search]').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ from: '2026-03-20', to: '2026-03-25' })
  })

  it('says why it is empty and offers Yoklama al', async () => {
    spyList([])
    const { w } = await mountTab(BASE, CourseAttendanceTab)
    expect(w.text()).toContain(t.attendance.list.emptyTitle)
    const cta = w.findAll('a').filter((a) => a.text() === t.attendance.take)
    expect(cta.length).toBeGreaterThan(0)
    expect(cta.every((a) => a.attributes('href') === `${BASE}/new`)).toBe(true)
  })

  it('says nothing was found in a filtered range, with a way to clear it', async () => {
    spyList([])
    const { w } = await mountTab(`${BASE}?from=2026-03-01`, CourseAttendanceTab)
    expect(w.text()).toContain(t.attendance.list.emptyFilterTitle)
    expect(w.text()).toContain(t.attendance.list.clear)
  })

  it('shows an error with a retry', async () => {
    const list = vi.spyOn(attendanceApi, 'list').mockRejectedValueOnce(new ApiError(500, 'X', 'x')).mockResolvedValue(pageOf([summary()]) as never)
    const { w } = await mountTab(BASE, CourseAttendanceTab)
    expect(w.text()).toContain(t.errors.generic)
    await w.findAll('button').find((b) => b.text() === t.ui.retry)!.trigger('click')
    await flushPromises()
    expect(list).toHaveBeenCalledTimes(2)
    expect(w.find('[data-test=session-a1]').exists()).toBe(true)
  })

  describe('without the ATTENDANCE plan feature', () => {
    it('still lists and exports, hides Yoklama al and shows the calm notice', async () => {
      plan(false)
      spyList([summary()])
      const { w } = await mountTab(BASE, CourseAttendanceTab)
      expect(w.find('[data-test=plan-notice]').exists()).toBe(true)
      expect(w.find('[data-test=take]').exists()).toBe(false)
      expect(w.find('[data-test=session-a1]').exists()).toBe(true)
      expect(w.find('[data-test=export-toggle]').exists()).toBe(true)
    })

    it('has no Yoklama al in the empty state either', async () => {
      plan(false)
      spyList([])
      const { w } = await mountTab(BASE, CourseAttendanceTab)
      expect(w.findAll('a').filter((a) => a.text() === t.attendance.take)).toHaveLength(0)
      expect(w.text()).toContain(t.attendance.list.emptyReadOnly)
    })

    it('counts a kurum with enforcement off as Pro', async () => {
      plan(false, false)
      spyList([summary()])
      const { w } = await mountTab(BASE, CourseAttendanceTab)
      expect(w.find('[data-test=take]').exists()).toBe(true)
      expect(w.find('[data-test=plan-notice]').exists()).toBe(false)
    })
  })

  describe('Excel export', () => {
    const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    const FILE = 'kursbul-voleybol-yoklama-2026-03-01-2026-03-31.xlsx'
    let clicked: HTMLAnchorElement[] = []

    beforeEach(() => {
      clicked = []
      URL.createObjectURL = vi.fn(() => 'blob:export')
      URL.revokeObjectURL = vi.fn()
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(this: HTMLAnchorElement) {
        clicked.push(this)
      })
      setAuthHandlers({ getAccessToken: async () => 'secret-token', refresh: async () => false })
      spyList([summary()])
    })

    async function openExport() {
      const m = await mountTab(BASE, CourseAttendanceTab)
      await m.w.find('[data-test=export-toggle]').trigger('click')
      return m
    }
    const fields = (w: Mounted['w']) => ({
      from: w.findAll<HTMLInputElement>('[data-test=export] input[type=date]')[0]!,
      to: w.findAll<HTMLInputElement>('[data-test=export] input[type=date]')[1]!,
      kvkk: w.find<HTMLInputElement>('[data-test=export] input[type=checkbox]'),
      form: w.find('[data-test=export] form'),
    })
    const fileResponse = () =>
      new Response('xlsx-bytes', { status: 200, headers: { 'Content-Type': XLSX, 'Content-Disposition': `attachment; filename="${FILE}"` } })
    const errorResponse = (status: number, code: string) =>
      new Response(JSON.stringify({ code, message: 'server text' }), { status, headers: { 'Content-Type': 'application/json' } })

    it('is closed until asked for, and says the file has the names of children', async () => {
      const { w } = await mountTab(BASE, CourseAttendanceTab)
      expect(w.find('[data-test=export]').exists()).toBe(false)
      await w.find('[data-test=export-toggle]').trigger('click')
      expect(w.find('[data-test=export]').exists()).toBe(true)
      expect(w.text()).toContain(t.attendance.export.kvkk)
      expect(w.find('[data-test=export-toggle]').attributes('aria-expanded')).toBe('true')
    })

    it('needs the KVKK tick: without it nothing is requested', async () => {
      const f = vi.fn()
      vi.stubGlobal('fetch', f)
      const { w } = await openExport()
      await fields(w).form.trigger('submit')
      expect(w.text()).toContain(t.attendance.export.kvkkRequired)
      expect(f).not.toHaveBeenCalled()
    })

    it('refuses a missing start, an end before it and more than 366 days, before asking the API', async () => {
      const f = vi.fn()
      vi.stubGlobal('fetch', f)
      const { w } = await openExport()
      const x = fields(w)
      await x.kvkk.setValue(true)
      await x.from.setValue('')
      await x.form.trigger('submit')
      expect(w.text()).toContain(t.attendance.export.fromRequired)
      await x.from.setValue('2026-03-10')
      await x.to.setValue('2026-03-01')
      await x.form.trigger('submit')
      expect(w.text()).toContain(t.attendance.export.toBeforeFrom)
      await x.from.setValue('2026-01-01')
      await x.to.setValue('2027-01-02') // 367 days
      await x.form.trigger('submit')
      expect(w.text()).toContain(t.attendance.export.tooLong)
      expect(f).not.toHaveBeenCalled()
    })

    it('downloads with the token in the header only, saves under the file name and says so', async () => {
      const f = vi.fn(async () => fileResponse())
      vi.stubGlobal('fetch', f)
      const { w } = await openExport()
      const x = fields(w)
      await x.from.setValue('2026-03-01')
      await x.to.setValue('2026-03-31')
      await x.kvkk.setValue(true)
      await x.form.trigger('submit')
      await flushPromises()

      const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]
      expect(url).toBe('/api/v1/providers/p1/courses/c1/attendance/export?from=2026-03-01&to=2026-03-31&acknowledgeKvkk=true')
      expect(url).not.toContain('secret-token')
      expect((init.headers as Record<string, string>).Authorization).toBe('Bearer secret-token')
      expect(clicked).toHaveLength(1)
      expect(clicked[0]!.download).toBe(FILE)
      expect(w.text()).toContain(t.attendance.export.done(FILE))
    })

    it('leaves `to` out when it is empty (one day)', async () => {
      const f = vi.fn(async () => fileResponse())
      vi.stubGlobal('fetch', f)
      const { w } = await openExport()
      const x = fields(w)
      await x.from.setValue('2026-03-05')
      await x.to.setValue('')
      await x.kvkk.setValue(true)
      await x.form.trigger('submit')
      await flushPromises()
      expect((f.mock.calls[0] as unknown as [string])[0]).toBe('/api/v1/providers/p1/courses/c1/attendance/export?from=2026-03-05&acknowledgeKvkk=true')
    })

    it.each([
      [400, 'EXPORT_RANGE_INVALID'],
      [400, 'EXPORT_TOO_LARGE'],
      [400, 'KVKK_ACKNOWLEDGEMENT_REQUIRED'],
    ])('says %s %s in words, never the server text', async (status, code) => {
      vi.stubGlobal('fetch', vi.fn(async () => errorResponse(status, code)))
      const { w } = await openExport()
      const x = fields(w)
      await x.kvkk.setValue(true)
      await x.form.trigger('submit')
      await flushPromises()
      expect(w.text()).toContain(t.errors.byCode[code])
      expect(w.text()).not.toContain('server text')
      expect(clicked).toHaveLength(0)
    })

    it('says a 429 in words', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => errorResponse(429, 'TOO_MANY_REQUESTS')))
      const { w } = await openExport()
      await fields(w).kvkk.setValue(true)
      await fields(w).form.trigger('submit')
      await flushPromises()
      expect(w.text()).toContain(t.attendance.export.rateLimited)
    })

    it('stays open without the ATTENDANCE plan feature (it is a read)', async () => {
      plan(false)
      vi.stubGlobal('fetch', vi.fn(async () => fileResponse()))
      const { w } = await openExport()
      await fields(w).kvkk.setValue(true)
      await fields(w).form.trigger('submit')
      await flushPromises()
      expect(clicked).toHaveLength(1)
    })
  })
})

describe('taking a new yoklama', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
  })
  const roster = (...ids: string[]) => vi.spyOn(attendanceApi, 'roster').mockResolvedValue(rosterOf(...ids) as never)
  const openNew = (over: Record<string, unknown> = {}) => mountTab(`${BASE}/new`, CourseAttendanceFormTab, over)
  const boxes = (w: Mounted['w']) => w.findAll<HTMLInputElement>('ul input[type=checkbox]')
  const counter = (w: Mounted['w']) => w.find('[data-test=counter]').text()

  it('starts at the Turkish now and loads the roster of that moment', async () => {
    const r = roster('1', '2')
    const { w } = await openNew()
    expect(w.find<HTMLInputElement>('[data-test=date]').element.value).toBe('2026-03-10')
    expect(w.find<HTMLInputElement>('[data-test=time]').element.value).toBe('15:00')
    expect(r).toHaveBeenCalledWith('p1', 'c1', '2026-03-10T12:00:00Z')
    expect(boxes(w)).toHaveLength(2)
    expect(boxes(w).every((b) => !b.element.checked)).toBe(true)
    expect(counter(w)).toBe('Gelen 0Gelmeyen 2')
  })

  it('counts live, ticks all and none, and shows Not only for unticked rows', async () => {
    roster('1', '2', '3')
    const { w } = await openNew()
    expect(w.findAll('ul input[type=text]')).toHaveLength(3)
    await boxes(w)[0]!.setValue(true)
    expect(counter(w)).toBe('Gelen 1Gelmeyen 2')
    expect(w.findAll('ul input[type=text]')).toHaveLength(2)
    expect(w.find('[data-test=row-1] input[type=text]').exists()).toBe(false)
    await w.find('[data-test=mark-all]').trigger('click')
    expect(counter(w)).toBe('Gelen 3Gelmeyen 0')
    expect(w.findAll('ul input[type=text]')).toHaveLength(0)
    expect(w.find('[data-test=note-hint]').exists()).toBe(false)
    await w.find('[data-test=mark-none]').trigger('click')
    expect(counter(w)).toBe('Gelen 0Gelmeyen 3')
    expect(w.find('[data-test=note-hint]').text()).toBe(t.attendance.form.noteHint)
  })

  it('makes each row a big tick target and marks a passive student with a word', async () => {
    vi.spyOn(attendanceApi, 'roster').mockResolvedValue(rosterOf('1', 'p') as never)
    const { w } = await openNew()
    expect(w.find('[data-test=row-1] label.tick input[type=checkbox]').exists()).toBe(true)
    expect(w.find('[data-test=row-p]').text()).toContain(t.status.passive)
    expect(w.find('[data-test=row-1]').text()).not.toContain(t.status.passive)
  })

  it('sends the whole list: ticked as present, unticked with their trimmed note, and goes to the new yoklama with a message', async () => {
    roster('1', '2', '3')
    const create = vi.spyOn(attendanceApi, 'create').mockResolvedValue(session({ id: 'new-1' }) as never)
    vi.spyOn(attendanceApi, 'get').mockResolvedValue(session({ id: 'new-1' }) as never)
    const { w, router } = await openNew()
    await boxes(w)[0]!.setValue(true)
    await w.find<HTMLInputElement>('[data-test=row-2] input[type=text]').setValue('  hasta  ')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(create).toHaveBeenCalledWith('p1', 'c1', {
      heldAt: '2026-03-10T12:00:00Z',
      entries: [
        { studentId: '1', present: true },
        { studentId: '2', present: false, note: 'hasta' },
        { studentId: '3', present: false },
      ],
    })
    expect(router.currentRoute.value.path).toBe(`${BASE}/new-1`)
    expect(w.text()).toContain(t.attendance.saved) // the open yoklama shows the saved message
  })

  it('keeps a typed note when the student is ticked and unticked again, and sends none while ticked', async () => {
    roster('1')
    const create = vi.spyOn(attendanceApi, 'create').mockRejectedValue(new ApiError(500, 'X', 'x'))
    const { w } = await openNew()
    await w.find<HTMLInputElement>('[data-test=row-1] input[type=text]').setValue('geç kalacak')
    await boxes(w)[0]!.setValue(true)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(create).toHaveBeenLastCalledWith('p1', 'c1', expect.objectContaining({ entries: [{ studentId: '1', present: true }] }))
    await boxes(w)[0]!.setValue(false)
    expect(w.find<HTMLInputElement>('[data-test=row-1] input[type=text]').element.value).toBe('geç kalacak')
  })

  it('loads the roster again when the date changes and keeps the ticks of students still on it', async () => {
    const r = vi.spyOn(attendanceApi, 'roster').mockResolvedValueOnce(rosterOf('1', '2') as never).mockResolvedValue(rosterOf('2', '3') as never)
    const { w } = await openNew()
    await boxes(w)[1]!.setValue(true) // student 2 came
    const date = w.find<HTMLInputElement>('[data-test=date]')
    await date.setValue('2026-03-09')
    await date.trigger('change')
    await flushPromises()
    expect(r).toHaveBeenLastCalledWith('p1', 'c1', '2026-03-09T12:00:00Z')
    expect(w.findAll('[data-test^=row-]').map((li) => li.attributes('data-test'))).toEqual(['row-2', 'row-3'])
    expect(boxes(w)[0]!.element.checked).toBe(true)
    expect(boxes(w)[1]!.element.checked).toBe(false)
  })

  it('reloads for a changed time, converting the Turkish time to the instant', async () => {
    const r = roster('1')
    const { w } = await openNew()
    const time = w.find<HTMLInputElement>('[data-test=time]')
    await time.setValue('01:30')
    await time.trigger('change')
    await flushPromises()
    expect(r).toHaveBeenLastCalledWith('p1', 'c1', '2026-03-09T22:30:00Z')
  })

  it('refuses a time more than a day ahead without asking the API', async () => {
    const r = roster('1')
    const create = vi.spyOn(attendanceApi, 'create')
    const { w } = await openNew()
    const date = w.find<HTMLInputElement>('[data-test=date]')
    await date.setValue('2026-03-20')
    await date.trigger('change')
    expect(w.text()).toContain(t.attendance.timeProblems.future)
    expect(r).toHaveBeenCalledTimes(1)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(create).not.toHaveBeenCalled()
    expect(w.find('[data-test=time]').attributes('aria-invalid')).toBe('true')
  })

  it('offers the lesson times of the course and picks one', async () => {
    const r = roster('1')
    const { w } = await openNew({ scheduleSlots: [{ dayOfWeek: 1, startTime: '18:00', endTime: '19:30' }, { dayOfWeek: 2, startTime: '19:00', endTime: '20:00' }] })
    const labels = w.findAll('[data-test=suggestion]').map((b) => b.text())
    expect(labels).toEqual([t.attendance.form.suggestionToday('19:00'), t.attendance.form.suggestionPast('Pazartesi', '18:00')])
    await w.findAll('[data-test=suggestion]')[1]!.trigger('click')
    await flushPromises()
    expect(w.find<HTMLInputElement>('[data-test=date]').element.value).toBe('2026-03-09')
    expect(w.find<HTMLInputElement>('[data-test=time]').element.value).toBe('18:00')
    expect(r).toHaveBeenLastCalledWith('p1', 'c1', '2026-03-09T15:00:00Z')
  })

  it('says no student was enrolled that day, links to Üyeler and cannot be saved', async () => {
    roster()
    const { w } = await openNew()
    expect(w.text()).toContain(t.attendance.form.emptyTitle)
    expect(w.find('[data-test=members-link]').attributes('href')).toBe('/panel/courses/c1/members')
    expect(w.find<HTMLButtonElement>('[data-test=save]').element.disabled).toBe(true)
  })

  it('puts a taken second under the time field with a link to the yoklama that holds it', async () => {
    roster('1')
    vi.spyOn(attendanceApi, 'create').mockRejectedValue(new ApiError(409, 'ATTENDANCE_ALREADY_EXISTS', 'x'))
    const list = vi
      .spyOn(attendanceApi, 'list')
      .mockResolvedValue(pageOf([summary({ id: 'other', heldAt: '2026-03-09T15:00:00Z' }), summary({ id: 'same', heldAt: '2026-03-10T12:00:00Z' })]) as never)
    const { w } = await openNew()
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.errors.byCode.ATTENDANCE_ALREADY_EXISTS)
    expect(list).toHaveBeenCalledWith('p1', 'c1', { from: '2026-03-10', to: '2026-03-10', size: 100 })
    expect(w.find('[data-test=existing]').attributes('href')).toBe(`${BASE}/same`)
  })

  it('shows only the message when the existing yoklama cannot be found', async () => {
    roster('1')
    vi.spyOn(attendanceApi, 'create').mockRejectedValue(new ApiError(409, 'ATTENDANCE_ALREADY_EXISTS', 'x'))
    vi.spyOn(attendanceApi, 'list').mockRejectedValue(new ApiError(500, 'X', 'x'))
    const { w } = await openNew()
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.errors.byCode.ATTENDANCE_ALREADY_EXISTS)
    expect(w.find('[data-test=existing]').exists()).toBe(false)
  })

  it('says a refused plan write (403) in words at the top', async () => {
    roster('1')
    vi.spyOn(attendanceApi, 'create').mockRejectedValue(new ApiError(403, 'PLAN_FEATURE_NOT_INCLUDED', 'x'))
    const { w } = await openNew()
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.errors.byCode.PLAN_FEATURE_NOT_INCLUDED)
  })

  it('shows the notice and no form when the plan has no ATTENDANCE', async () => {
    plan(false)
    roster('1')
    const { w } = await openNew()
    expect(w.find('[data-test=plan-notice]').exists()).toBe(true)
    expect(w.find('[data-test=save]').exists()).toBe(false)
    expect(w.find('form').exists()).toBe(false)
  })
})

describe('one yoklama', () => {
  const openOne = (over: Record<string, unknown> = {}) => {
    vi.spyOn(attendanceApi, 'get').mockResolvedValue(session(over) as never)
    return mountTab(`${BASE}/s1`, CourseAttendanceFormTab)
  }
  const boxes = (w: Mounted['w']) => w.findAll<HTMLInputElement>('ul input[type=checkbox]')

  it('is filled from the server: date, time, ticks, notes and who made it', async () => {
    const { w } = await openOne()
    expect(w.find<HTMLInputElement>('[data-test=date]').element.value).toBe('2026-03-10')
    expect(w.find<HTMLInputElement>('[data-test=time]').element.value).toBe('15:30')
    expect(w.find('[data-test=time]').attributes('step')).toBeUndefined()
    expect(boxes(w).map((b) => b.element.checked)).toEqual([true, false])
    expect(w.find<HTMLInputElement>('[data-test=row-2] input[type=text]').element.value).toBe('hasta')
    expect(w.find('[data-test=counter]').text()).toBe('Gelen 1Gelmeyen 1')
    expect(w.text()).toContain(t.attendance.list.createdBy('Ece Hoca'))
  })

  it('shows seconds when the yoklama has some', async () => {
    const { w } = await openOne({ heldTime: '15:30:15' })
    expect(w.find<HTMLInputElement>('[data-test=time]').element.value).toBe('15:30:15')
    expect(w.find('[data-test=time]').attributes('step')).toBe('1')
  })

  it('saves with the version, the new time and the entries, and says it was saved', async () => {
    const update = vi.spyOn(attendanceApi, 'update').mockResolvedValue(session({ version: 5 }) as never)
    const { w } = await openOne()
    await boxes(w)[1]!.setValue(true)
    await w.find<HTMLInputElement>('[data-test=time]').setValue('16:00')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(update).toHaveBeenCalledWith('p1', 'c1', 's1', {
      version: 4,
      heldAt: '2026-03-10T13:00:00Z',
      entries: [
        { studentId: '1', present: true },
        { studentId: '2', present: true },
      ],
    })
    expect(w.text()).toContain(t.attendance.saved)
  })

  it('reloads the latest on a stale version and says so', async () => {
    const get = vi
      .spyOn(attendanceApi, 'get')
      .mockResolvedValueOnce(session() as never)
      .mockResolvedValue(session({ version: 9, entries: [entry('1', { present: false })] }) as never)
    vi.spyOn(attendanceApi, 'update').mockRejectedValue(new ApiError(409, 'STALE_VERSION', 'x'))
    const { w } = await mountTab(`${BASE}/s1`, CourseAttendanceFormTab)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(get).toHaveBeenCalledTimes(2)
    expect(w.text()).toContain(t.attendance.form.stale)
    expect(boxes(w)).toHaveLength(1) // the latest list is shown
  })

  it('puts a taken time under the time field', async () => {
    vi.spyOn(attendanceApi, 'update').mockRejectedValue(new ApiError(409, 'ATTENDANCE_ALREADY_EXISTS', 'x'))
    vi.spyOn(attendanceApi, 'list').mockResolvedValue(pageOf([summary({ id: 'other', heldAt: '2026-03-10T13:00:00Z' })]) as never)
    const { w } = await openOne()
    await w.find<HTMLInputElement>('[data-test=time]').setValue('16:00')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[data-test=existing]').attributes('href')).toBe(`${BASE}/other`)
  })

  it('asks before deleting, says it cannot be undone, then goes back to the list', async () => {
    const remove = vi.spyOn(attendanceApi, 'remove').mockResolvedValue(undefined as never)
    const { w, router } = await openOne()
    await w.find('[data-test=delete]').trigger('click')
    const dialog = w.find('dialog')
    expect(dialog.attributes('open')).toBeDefined()
    expect(dialog.text()).toContain(t.dialog.irreversible)
    expect(dialog.text()).toContain('10 Mart 2026 saat 15:30')
    expect(remove).not.toHaveBeenCalled()
    await dialog.findAll('button').find((b) => b.text() === t.dialog.delete)!.trigger('click')
    await flushPromises()
    expect(remove).toHaveBeenCalledWith('p1', 'c1', 's1')
    expect(router.currentRoute.value.path).toBe(BASE)
  })

  it('does not delete when the person cancels', async () => {
    const remove = vi.spyOn(attendanceApi, 'remove')
    const { w } = await openOne()
    await w.find('[data-test=delete]').trigger('click')
    await w.find('dialog').findAll('button').find((b) => b.text() === t.dialog.cancel)!.trigger('click')
    expect(remove).not.toHaveBeenCalled()
    expect(w.find('dialog').attributes('open')).toBeUndefined()
  })

  it('is read only without the ATTENDANCE plan feature: no Kaydet, no Sil, ticks disabled, notice shown', async () => {
    plan(false)
    const { w } = await openOne()
    expect(w.find('[data-test=plan-notice]').exists()).toBe(true)
    expect(w.find('[data-test=save]').exists()).toBe(false)
    expect(w.find('[data-test=delete]').exists()).toBe(false)
    expect(boxes(w).every((b) => b.element.disabled)).toBe(true)
    expect(w.find('[data-test=date]').attributes('disabled')).toBeDefined()
    expect(w.text()).toContain('hasta') // the note is still readable
    expect(w.findAll('button').find((b) => b.text() === t.attendance.form.markAll)).toBeUndefined()
  })

  it('says when the yoklama is not found', async () => {
    vi.spyOn(attendanceApi, 'get').mockRejectedValue(new ApiError(404, 'ATTENDANCE_NOT_FOUND', 'x'))
    const { w } = await mountTab(`${BASE}/s1`, CourseAttendanceFormTab)
    expect(w.text()).toContain(t.attendance.form.notFoundTitle)
  })

  it('shows an error for any other failure', async () => {
    vi.spyOn(attendanceApi, 'get').mockRejectedValue(new ApiError(500, 'X', 'x'))
    const { w } = await mountTab(`${BASE}/s1`, CourseAttendanceFormTab)
    expect(w.text()).toContain(t.errors.generic)
  })
})
