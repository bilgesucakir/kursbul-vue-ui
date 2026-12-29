import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { attendanceApi } from '@/api/attendance'
import { courseApi } from '@/api/courses'
import { courseJoinApi } from '@/api/courseJoins'
import { duesApi } from '@/api/dues'
import { equipmentApi } from '@/api/equipment'
import { providerApi } from '@/api/providers'
import { studentApi } from '@/api/students'
import { COURSE_EDITOR } from '@/panel/courseEditor'
import { currentProvider } from '@/panel/currentProvider'
import DateField from '@/components/ui/DateField.vue'
import { setLang, t } from '@/i18n'
import StudentsView from './StudentsView.vue'
import StudentNewView from './StudentNewView.vue'
import StudentView from './StudentView.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import CourseMembersTab from './course/CourseMembersTab.vue'

vi.mock('@/api/students', async (original) => ({
  ...(await original<typeof import('@/api/students')>()),
  studentApi: {
    list: vi.fn(), counts: vi.fn(), attendance: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), setStatus: vi.fn(), remove: vi.fn(), enrol: vi.fn(),
    endEnrolment: vi.fn(), updateEnrolment: vi.fn(),
  },
}))
vi.mock('@/api/courses', () => ({ courseApi: { list: vi.fn() } }))
vi.mock('@/api/courseJoins', () => ({
  courseJoinApi: { getCode: vi.fn(), saveCode: vi.fn(), renewCode: vi.fn(), list: vi.fn(), count: vi.fn(), accept: vi.fn(), reject: vi.fn() },
}))
vi.mock('@/api/providers', () => ({ providerApi: { membership: vi.fn() } }))
vi.mock('@/api/dues', () => ({ duesApi: { history: vi.fn() } }))
vi.mock('@/api/attendance', () => ({ attendanceApi: { exportAll: vi.fn(), any: vi.fn() } }))
vi.mock('@/api/equipment', () => ({ equipmentApi: { studentEquipment: vi.fn() } }))

setLang('tr')

// jsdom has no modal dialog: a minimal stand-in so ConfirmDialog can open
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
}

const page = { template: '<div />' }

function setProvider(role: 'OWNER' | 'STAFF' = 'OWNER') {
  currentProvider.state.providers = [{ id: 'p1', name: 'Demo', myRole: role }]
  currentProvider.state.selectedId = 'p1'
}

/** A plan with or without student management; `enforce` false counts as Pro. */
function plan(included: boolean, enforce = true) {
  vi.mocked(providerApi.membership).mockResolvedValue({
    enforce,
    entitlements: [{ key: 'STUDENT_MANAGEMENT', enabled: included, limit: null, used: null }],
  } as never)
}

const course = (over: Record<string, unknown> = {}) => ({
  id: 'c1', name: 'Kız Voleybol Okulu', status: 'PUBLISHED', free: false, priceAmount: 1200, billingPeriod: 'MONTHLY',
  hasActiveDiscount: false, discountedPriceAmount: null, ...over,
})
const pageOf = <T>(items: T[]) => ({ items, page: 0, size: 20, totalElements: items.length, totalPages: 1 })

const row = (over: Record<string, unknown> = {}) => ({
  id: 's1', firstName: 'Ayşe', lastName: 'Yılmaz', birthDate: '2014-05-01', age: 12, status: 'ACTIVE', source: 'MANUAL',
  appliedViaApp: false, linkedToAccount: false, openCourses: [{ id: 'c1', name: 'Kız Voleybol Okulu' }], createdAt: '2026-12-01T10:00:00Z', ...over,
})

const enrolment = (over: Record<string, unknown> = {}) => ({
  id: 'e1', courseId: 'c1', courseName: 'Kız Voleybol Okulu', startDate: '2026-09-01', endDate: null, open: true, source: 'MANUAL',
  applicationId: null, firstDuesPeriodStart: null, personalAmount: 900, createdAt: '2026-09-01T10:00:00Z',
  courseFree: false, coursePriceAmount: 1200, courseCurrency: 'TRY', courseBillingPeriod: 'MONTHLY', courseDiscountedPriceAmount: null,
  courseHasActiveDiscount: false, ...over,
})
const student = (over: Record<string, unknown> = {}) => ({
  ...row(), version: 2, gender: null, schoolGrade: null, guardianFirstName: 'Fatma', guardianLastName: 'Yılmaz', guardianPhone: '+905321234567',
  guardianEmail: null, guardianRelationship: 'MOTHER', studentPhone: null, studentEmail: null, note: null, enrolments: [enrolment()],
  updatedAt: '2026-12-01T10:00:00Z', ...over,
})

async function mountAt(path: string, routePath: string, view: object) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/panel/students', component: view },
      { path: '/panel/students/new', component: view },
      { path: '/panel/students/:id', component: view },
      { path: '/panel/membership', component: page },
      { path: '/panel/courses/:id', component: page },
      { path: routePath, component: view },
    ],
  })
  await router.push(path)
  await router.isReady()
  const w = mount(view, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { w, router }
}

beforeEach(() => {
  vi.clearAllMocks()
  document.body.innerHTML = ''
  setProvider('OWNER')
  plan(true)
  vi.mocked(courseApi.list).mockResolvedValue(pageOf([course()]) as never)
  vi.mocked(courseJoinApi.count).mockResolvedValue({ pending: 0 })
  vi.mocked(studentApi.counts).mockResolvedValue({ total: 7, byStatus: { ACTIVE: 5, PASSIVE: 2 } })
  vi.mocked(studentApi.attendance).mockResolvedValue({ summary: { sessionCount: 0, presentCount: 0, absentCount: 0 }, items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 })
  vi.mocked(attendanceApi.any).mockResolvedValue(true)
  vi.mocked(duesApi.history).mockResolvedValue(pageOf([]) as never)
  vi.mocked(equipmentApi.studentEquipment).mockResolvedValue({ heldNowQuantity: 0, loans: pageOf([]) } as never)
})

describe('/panel/students (the list)', () => {
  it('shows name, age, courses, source and whether an app account is linked', async () => {
    vi.mocked(studentApi.list).mockResolvedValue(
      pageOf([row(), row({ id: 's2', firstName: 'Can', lastName: 'Demir', age: 9, source: 'JOIN_CODE', linkedToAccount: true, openCourses: [] })]) as never,
    )
    const { w } = await mountAt('/panel/students', '/panel/students', StudentsView)
    const text = w.text()
    expect(w.find('a[href="/panel/students/s1"]').text()).toBe('Ayşe Yılmaz')
    expect(text).toContain('Kız Voleybol Okulu')
    expect(text).toContain(t.students.list.sources.MANUAL)
    expect(text).toContain(t.students.list.sources.JOIN_CODE)
    expect(text).toContain(t.students.list.noCourses)
    const rows = w.findAll('tbody tr')
    expect(rows[0]!.text()).toContain(t.students.list.no)
    expect(rows[1]!.text()).toContain(t.students.list.yes)
    expect(w.find('a[href="/panel/students/new"]').text()).toBe(t.students.add)
    expect(w.find('table.rows').exists()).toBe(true)
  })

  it('no student yet: the add button is there once, above', async () => {
    vi.mocked(studentApi.list).mockResolvedValue(pageOf([]) as never)
    const { w } = await mountAt('/panel/students', '/panel/students', StudentsView)
    expect(w.text()).toContain(t.students.list.emptyTitle)
    expect(w.findAll('a[href="/panel/students/new"]')).toHaveLength(1)
  })

  it('has a Durum column: Aktif, and Pasif in its own cell instead of next to the name; no initials circle', async () => {
    vi.mocked(studentApi.list).mockResolvedValue(pageOf([row(), row({ id: 's2', firstName: 'Can', lastName: 'Demir', status: 'PASSIVE' })]) as never)
    const { w } = await mountAt('/panel/students', '/panel/students', StudentsView)
    expect(w.findAll('thead th').map((h) => h.text())).toContain(t.students.list.cols.status)
    const cells = w.findAll('tbody [data-test=status]')
    expect(cells.map((c) => c.text())).toEqual([t.status.active, t.status.passive])
    expect(w.find('td.name a').text()).toBe('Ayşe Yılmaz')
    expect(w.find('table.rows').classes()).toContain('stack') // phones: the rows become cards
    expect(w.findAll('tbody td').every((c) => c.attributes('data-label') !== undefined)).toBe(true)
    expect(w.find('td.name .av').exists()).toBe(false) // no initials circle before the name (owner 2026-12-24)
    expect(w.find('[data-test=export-toggle]').classes()).toContain('excel')
  })

  it('shows the Durum words without counts (owner 2026-12-24); the summary comes from one counts request that follows the search but not the status; the search button is the filled primary magnifier', async () => {
    vi.mocked(studentApi.list).mockResolvedValue(pageOf([row()]) as never)
    const { w } = await mountAt('/panel/students?q=ay&course=c1&source=JOIN_CODE&status=PASSIVE', '/panel/students', StudentsView)
    const options = w.findAll('[data-test=status-filter] option').map((a) => a.text())
    expect(options).toEqual([t.filterUi.all(t.students.list.statusLabel), t.students.list.statuses.ACTIVE, t.students.list.statuses.PASSIVE])
    expect((w.get('[data-test=status-filter]').element as HTMLSelectElement).value).toBe('PASSIVE')
    expect(w.get('[data-test=search]').attributes('aria-label')).toBe(t.students.list.search)
    expect(w.get('[data-test=search]').classes()).not.toContain('secondary')
    expect(w.get('.lead').text()).toBe(t.students.list.summary(7, 5))
    expect(studentApi.counts).toHaveBeenCalledTimes(1)
    expect(studentApi.counts).toHaveBeenCalledWith('p1', { courseId: 'c1', source: 'JOIN_CODE', q: 'ay' })
  })

  it('the Durum select changes the status in the address at once', async () => {
    vi.mocked(studentApi.list).mockResolvedValue(pageOf([row()]) as never)
    const { w, router } = await mountAt('/panel/students?page=2', '/panel/students', StudentsView)
    await w.get('[data-test=status-filter]').setValue('ACTIVE')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ status: 'ACTIVE' })
  })

  it('one button clears the filters (no chip per filter), "Sırala" stays', async () => {
    vi.mocked(studentApi.list).mockResolvedValue(pageOf([row()]) as never)
    const { w, router } = await mountAt('/panel/students?q=ay&source=JOIN_CODE&sort=AGE_ASC', '/panel/students', StudentsView)
    expect(w.findAll('button.chip.removable')).toHaveLength(0)
    expect((w.get('#stu-source').element as HTMLSelectElement).value).toBe('JOIN_CODE')
    await w.get('[data-test=clear-filters]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ sort: 'AGE_ASC' })
  })

  it('"Sırala": name, age and course, both ways, asked from the API', async () => {
    vi.mocked(studentApi.list).mockResolvedValue(pageOf([row()]) as never)
    const { w } = await mountAt('/panel/students', '/panel/students', StudentsView)
    expect(w.findAll('#stu-sort option').map((o) => o.attributes('value'))).toEqual(['NAME_ASC', 'NAME_DESC', 'AGE_ASC', 'AGE_DESC', 'COURSE_ASC', 'COURSE_DESC'])
    await w.get('#stu-sort').setValue('COURSE_DESC')
    await flushPromises()
    expect(studentApi.list).toHaveBeenLastCalledWith('p1', expect.objectContaining({ sort: 'COURSE_DESC' }))
  })

  it('leaves the numbers out of the Durum select when the counts request fails', async () => {
    vi.mocked(studentApi.list).mockResolvedValue(pageOf([row()]) as never)
    vi.mocked(studentApi.counts).mockRejectedValue(new Error('x'))
    const { w } = await mountAt('/panel/students', '/panel/students', StudentsView)
    expect(w.findAll('[data-test=status-filter] option').map((a) => a.text())).toEqual([t.filterUi.all(t.students.list.statusLabel), t.students.list.statuses.ACTIVE, t.students.list.statuses.PASSIVE])
    expect(w.find('.lead').exists()).toBe(false)
  })

  it('the Yoklama download is off while no yoklama was ever taken', async () => {
    vi.mocked(studentApi.list).mockResolvedValue(pageOf([row()]) as never)
    vi.mocked(attendanceApi.any).mockResolvedValue(false)
    const { w } = await mountAt('/panel/students', '/panel/students', StudentsView)
    expect(w.find('[data-test=export-toggle]').attributes('disabled')).toBeDefined()
  })

  it('offers the Yoklama Excel file of all courses, with an optional course, and sends the KVKK tick', async () => {
    vi.mocked(studentApi.list).mockResolvedValue(pageOf([row()]) as never)
    vi.mocked(attendanceApi.exportAll).mockResolvedValue('kursbul-yoklama.xlsx')
    const { w } = await mountAt('/panel/students', '/panel/students', StudentsView)
    expect(w.find('[data-test=export]').exists()).toBe(false)
    await w.find('[data-test=export-toggle]').trigger('click')
    // without the tick nothing is downloaded
    await w.find('[data-test=export] button[type=submit]').trigger('click')
    await flushPromises()
    expect(attendanceApi.exportAll).not.toHaveBeenCalled()
    await w.find('[data-test=export-course]').setValue('c1')
    await w.find('[data-test=export] input[type=checkbox]').setValue(true)
    await w.find('[data-test=export] form').trigger('submit')
    await flushPromises()
    expect(attendanceApi.exportAll).toHaveBeenCalledWith('p1', expect.objectContaining({ courseId: 'c1', from: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) }))
    expect(w.text()).toContain('kursbul-yoklama.xlsx')
  })

  it('sends the search, course, status, and source from the address to the API', async () => {
    vi.mocked(studentApi.list).mockResolvedValue(pageOf([row()]) as never)
    await mountAt('/panel/students?q=ay&course=c1&status=PASSIVE&source=JOIN_CODE&page=2', '/panel/students', StudentsView)
    expect(studentApi.list).toHaveBeenCalledWith(
      'p1',
      expect.objectContaining({ q: 'ay', courseId: 'c1', status: 'PASSIVE', source: 'JOIN_CODE', sort: 'NAME_ASC', page: 1 }),
    )
  })

  it('the search form puts its values in the address and goes back to page 1', async () => {
    vi.mocked(studentApi.list).mockResolvedValue(pageOf([row()]) as never)
    const { w, router } = await mountAt('/panel/students?page=3', '/panel/students', StudentsView)
    await w.find('#stu-source').setValue('MANUAL')
    await flushPromises()
    await w.find('#stu-q').setValue('Ayşe')
    await w.find('form[role=search]').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ q: 'Ayşe', source: 'MANUAL' })
  })

  it('with no students at all it says why and offers "Öğrenci ekle"', async () => {
    vi.mocked(studentApi.list).mockResolvedValue(pageOf([]) as never)
    const { w } = await mountAt('/panel/students', '/panel/students', StudentsView)
    expect(w.text()).toContain(t.students.list.emptyTitle)
    expect(w.findAll('a.btn').some((a) => a.text() === t.students.add)).toBe(true)
  })

  it('with filters and no match it offers to clear them instead', async () => {
    vi.mocked(studentApi.list).mockResolvedValue(pageOf([]) as never)
    const { w } = await mountAt('/panel/students?q=zzz', '/panel/students', StudentsView)
    expect(w.text()).toContain(t.students.list.emptyFilterTitle)
    expect(w.text()).not.toContain(t.students.list.emptyTitle)
  })

  it('without STUDENT_MANAGEMENT the list is shown with a calm notice and no add button', async () => {
    plan(false)
    vi.mocked(studentApi.list).mockResolvedValue(pageOf([row()]) as never)
    const { w } = await mountAt('/panel/students', '/panel/students', StudentsView)
    expect(w.find('[data-test=plan-notice]').text()).toContain('Öğrenci yönetimi Profesyonel planda')
    expect(w.find('a[href="/panel/students/new"]').exists()).toBe(false)
    expect(w.text()).toContain('Ayşe Yılmaz')
  })

  it('before launch (enforcement off) every kurum counts as Pro', async () => {
    plan(false, false)
    vi.mocked(studentApi.list).mockResolvedValue(pageOf([row()]) as never)
    const { w } = await mountAt('/panel/students', '/panel/students', StudentsView)
    expect(w.find('[data-test=plan-notice]').exists()).toBe(false)
    expect(w.find('a[href="/panel/students/new"]').exists()).toBe(true)
  })

  it('mentions pending joins when there are some', async () => {
    vi.mocked(studentApi.list).mockResolvedValue(pageOf([row()]) as never)
    vi.mocked(courseJoinApi.count).mockResolvedValue({ pending: 3 })
    const { w } = await mountAt('/panel/students', '/panel/students', StudentsView)
    expect(w.find('[data-test=pending-joins]').text()).toBe(t.students.pendingJoins(3))
  })
})

describe('/panel/students/new', () => {
  const open = () => mountAt('/panel/students/new', '/panel/students/new', StudentNewView)

  async function fill(w: Awaited<ReturnType<typeof open>>['w'], birth: [number, number, number]) {
    const texts = w.findAll('input[type=text]')
    await texts[0]!.setValue('Ali')
    await texts[1]!.setValue('Kaya')
    const [d, m, y] = w.findAll('fieldset select')
    await d!.setValue(birth[0])
    await m!.setValue(birth[1])
    await y!.setValue(birth[2])
  }

  it('nothing is sent while required fields are empty, and the messages sit under them', async () => {
    const { w } = await open()
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(studentApi.create).not.toHaveBeenCalled()
    expect(w.text()).toContain(t.validation.fixFields)
    expect(w.text()).toContain(t.validation.birthDateRequiredOther)
    // no health field: no label or field name mentions it (the note's hint only tells people not to write health data)
    expect(w.findAll('label, legend').map((l) => l.text()).join(' ')).not.toMatch(/sağlık|health|hastalık|alerji/i)
  })

  it('a child needs the guardian: the guardian block says so and the form refuses without it', async () => {
    const { w } = await open()
    await fill(w, [10, 3, new Date().getFullYear() - 8])
    expect(w.text()).toContain(t.students.form.guardianMinor)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(studentApi.create).not.toHaveBeenCalled()
    expect(w.text()).toContain(t.students.errors.guardianContact)
  })

  it('the courses are sent with the student in one request, each as {courseId}', async () => {
    vi.mocked(studentApi.create).mockResolvedValue(student({ id: 'new1' }) as never)
    const { w, router } = await open()
    await fill(w, [1, 1, 1990])
    await w.find('.courses input[type=checkbox]').setValue(true)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(studentApi.create).toHaveBeenCalledTimes(1)
    expect(vi.mocked(studentApi.create).mock.calls[0]![1]).toMatchObject({ firstName: 'Ali', lastName: 'Kaya', birthDate: '1990-01-01', courses: [{ courseId: 'c1' }] })
    expect(studentApi.enrol).not.toHaveBeenCalled()
    expect(router.currentRoute.value.path).toBe('/panel/students/new1')
  })

  it('the discount tick shows only for a course with an İndirim, is off by default and is sent when ticked', async () => {
    vi.mocked(courseApi.list).mockResolvedValue(
      pageOf([course(), course({ id: 'c2', name: 'Piyano', hasActiveDiscount: true, discountedPriceAmount: 1080 })]) as never,
    )
    vi.mocked(studentApi.create).mockResolvedValue(student({ id: 'new2' }) as never)
    vi.mocked(studentApi.enrol).mockResolvedValue(enrolment() as never)
    const { w } = await open()
    await fill(w, [1, 1, 1990])
    const boxes = () => w.findAll('.courses input[type=checkbox]')
    await boxes()[0]!.setValue(true)
    expect(w.text()).not.toContain(t.students.form.keepDiscount)
    await boxes()[1]!.setValue(true)
    expect(w.text()).toContain(t.students.form.keepDiscount)
    expect(w.text()).toContain('1.080 TL')
    const tick = boxes()[2]!
    expect((tick.element as HTMLInputElement).checked).toBe(false)
    await tick.setValue(true)
    await w.find('form').trigger('submit')
    await flushPromises()
    // one request, all or nothing: each course with its own options, the discounted one with the flag
    expect(studentApi.create).toHaveBeenCalledTimes(1)
    expect(vi.mocked(studentApi.create).mock.calls[0]![1]).not.toHaveProperty('courseIds')
    expect(vi.mocked(studentApi.create).mock.calls[0]![1]).toMatchObject({ courses: [{ courseId: 'c1' }, { courseId: 'c2', keepDiscountedPrice: true }] })
    expect(studentApi.enrol).not.toHaveBeenCalled()
  })

  it('a start date travels with its own course in the same request', async () => {
    vi.mocked(courseApi.list).mockResolvedValue(pageOf([course(), course({ id: 'c2', name: 'Piyano' })]) as never)
    vi.mocked(studentApi.create).mockResolvedValue(student({ id: 'new3' }) as never)
    const { w } = await open()
    await fill(w, [1, 1, 1990])
    const boxes = () => w.findAll('.courses input[type=checkbox]')
    await boxes()[0]!.setValue(true)
    await boxes()[1]!.setValue(true)
    const dates = w.findAllComponents({ name: 'DateField' })
    await dates[1]!.vm.$emit('update:modelValue', '2027-01-05')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(vi.mocked(studentApi.create).mock.calls[0]![1]).toMatchObject({ courses: [{ courseId: 'c1' }, { courseId: 'c2', startDate: '2027-01-05' }] })
    expect(studentApi.enrol).not.toHaveBeenCalled()
  })

  it.each(['DUPLICATE_COURSE', 'TOO_MANY_COURSES'])('%s from the API is said in words under the courses and nothing typed is lost', async (code) => {
    vi.mocked(studentApi.create).mockRejectedValue(new ApiError(400, code, 'x'))
    const { w } = await open()
    await fill(w, [1, 1, 1990])
    await w.find('.courses input[type=checkbox]').setValue(true)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(t.errors.byCode[code]).toBeTruthy()
    expect(w.find('.courses').text()).toContain(t.errors.byCode[code]!)
    expect(w.find<HTMLInputElement>('input[type=text]').element.value).toBe('Ali')
  })

  it('NO_ACTIVE_DISCOUNT from the API is said in words and nothing typed is lost', async () => {
    vi.mocked(courseApi.list).mockResolvedValue(pageOf([course({ hasActiveDiscount: true, discountedPriceAmount: 1080 })]) as never)
    vi.mocked(studentApi.create).mockRejectedValue(new ApiError(409, 'NO_ACTIVE_DISCOUNT', 'x'))
    const { w } = await open()
    await fill(w, [1, 1, 1990])
    await w.find('.courses input[type=checkbox]').setValue(true)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.errors.byCode.NO_ACTIVE_DISCOUNT)
    expect(w.find<HTMLInputElement>('input[type=text]').element.value).toBe('Ali')
  })

  it('without STUDENT_MANAGEMENT there is no form, only the notice', async () => {
    plan(false)
    const { w } = await open()
    expect(w.find('form').exists()).toBe(false)
    expect(w.find('[data-test=plan-notice]').exists()).toBe(true)
  })
})

describe('/panel/students/:id', () => {
  const open = () => mountAt('/panel/students/s1', '/panel/students/:id', StudentView)
  const li = (w: Awaited<ReturnType<typeof open>>['w']) => w.find('[data-test="enrolment-e1"]')

  it('shows the details, the courses and the personal price next to the course price', async () => {
    vi.mocked(studentApi.get).mockResolvedValue(student() as never)
    const { w } = await open()
    expect(w.find('h1').text()).toBe(t.students.page.title)
    expect(w.get('[data-test="student-name"]').text()).toBe('Ayşe Yılmaz')
    expect(w.find<HTMLInputElement>('input[type=text]').element.value).toBe('Ayşe')
    expect(li(w).text()).toContain('Kız Voleybol Okulu')
    expect(li(w).find('[data-test=personal-amount]').text()).toContain('900 TL')
    expect(li(w).find('[data-test=personal-amount]').text()).toContain(t.students.enrol.coursePrice('1.200 TL / ay'))
  })

  it('has the sections Aidat, Yoklama and Malzeme (the Malzeme one reads the student equipment)', async () => {
    vi.mocked(studentApi.get).mockResolvedValue(student() as never)
    const { w } = await open()
    for (const s of [t.dues.history.title, t.students.attendance.title, t.students.later.equipment]) expect(w.text()).toContain(s)
  })

  it('shows the price next to Kişisel ücret from the enrolment itself, without a course list', async () => {
    vi.mocked(courseApi.list).mockRejectedValue(new Error('x'))
    vi.mocked(studentApi.get).mockResolvedValue(
      student({ enrolments: [enrolment(), enrolment({ id: 'e2', courseId: 'c2', courseFree: true, coursePriceAmount: null, courseBillingPeriod: null, personalAmount: null })] }) as never,
    )
    const { w } = await open()
    expect(li(w).find('[data-test=personal-amount]').text()).toContain(t.students.enrol.coursePrice('1.200 TL / ay'))
    expect(w.find('[data-test="enrolment-e2"] [data-test=personal-amount]').text()).toContain(t.students.enrol.courseFree)
  })

  it('shows the attendance summary and a paged list across the courses, each row opening that yoklama', async () => {
    vi.mocked(studentApi.get).mockResolvedValue(
      student({ enrolments: [enrolment(), enrolment({ id: 'e2', open: false, endDate: '2026-10-01' }), enrolment({ id: 'e3', courseId: 'c2', courseName: 'Piyano' })] }) as never,
    )
    const item = (over: Record<string, unknown> = {}) => ({ sessionId: 'a1', courseId: 'c1', courseName: 'Kız Voleybol Okulu', heldAt: '2026-12-01T12:00:00Z', heldDate: '2026-12-01', heldTime: '15:00:00', present: true, note: null, ...over })
    vi.mocked(studentApi.attendance).mockImplementation(async (_p, _s, params) =>
      params?.page === 1
        ? ({ summary: { sessionCount: 12, presentCount: 9, absentCount: 3 }, items: [item({ sessionId: 'a3' })], page: 1, size: 10, totalElements: 11, totalPages: 2 } as never)
        : ({ summary: { sessionCount: 12, presentCount: 9, absentCount: 3 }, items: [item(), item({ sessionId: 'a2', courseId: 'c2', courseName: 'Piyano', present: false, note: 'hasta' })], page: 0, size: 10, totalElements: 11, totalPages: 2 } as never),
    )
    const { w } = await open()
    expect(studentApi.attendance).toHaveBeenCalledWith('p1', 's1', expect.objectContaining({ page: 0, size: 10 }))
    const sum = w.find('[data-test=att-summary]').text()
    expect(sum).toContain('12')
    expect(sum).toContain('9')
    expect(sum).toContain('3')
    expect(w.find('[data-test=att-a1] a').attributes('href')).toBe('/panel/courses/c1/attendance/a1')
    expect(w.find('[data-test=att-a2] a').attributes('href')).toBe('/panel/courses/c2/attendance/a2')
    expect(w.find('[data-test=att-a1]').text()).toContain(t.students.attendance.came)
    expect(w.find('[data-test=att-a2]').text()).toContain(t.students.attendance.missed)
    expect(w.find('[data-test=att-a2]').text()).toContain('hasta')
    // the course filter lists each course of the student once
    expect(w.findAll('[data-test=att-course] option').map((o) => o.text())).toEqual([t.students.attendance.allCourses, 'Kız Voleybol Okulu', 'Piyano'])
    await w.find('[data-test=att-next]').trigger('click')
    await flushPromises()
    expect(studentApi.attendance).toHaveBeenLastCalledWith('p1', 's1', expect.objectContaining({ page: 1 }))
    expect(w.find('[data-test=att-a3]').exists()).toBe(true)
    await w.find('[data-test=att-course]').setValue('c2')
    await flushPromises()
    expect(studentApi.attendance).toHaveBeenLastCalledWith('p1', 's1', expect.objectContaining({ courseId: 'c2', page: 0 }))
  })

  it('says when the student has no attendance yet', async () => {
    vi.mocked(studentApi.get).mockResolvedValue(student() as never)
    const { w } = await open()
    expect(w.find('[data-test=att-empty]').text()).toBe(t.students.attendance.empty)
  })

  it('changes the personal price: the typed amount is read and sent, the dates are kept', async () => {
    vi.mocked(studentApi.get).mockResolvedValue(student() as never)
    vi.mocked(studentApi.updateEnrolment).mockResolvedValue(enrolment({ personalAmount: 1100.5 }) as never)
    const { w } = await open()
    await li(w).find('button.secondary').trigger('click')
    const amount = li(w).findAll('input[type=text]')[0]!
    expect((amount.element as HTMLInputElement).value).toBe('900')
    expect(li(w).text()).toContain(t.students.enrol.personalAmountHint)
    await amount.setValue('1.100,50')
    await li(w).find('form').trigger('submit')
    await flushPromises()
    expect(studentApi.updateEnrolment).toHaveBeenCalledWith('p1', 's1', 'e1', { startDate: '2026-09-01', firstDuesPeriodStart: null, personalAmount: 1100.5 })
  })

  it('removes the personal price with null so the course price is used again', async () => {
    vi.mocked(studentApi.get).mockResolvedValue(student() as never)
    vi.mocked(studentApi.updateEnrolment).mockResolvedValue(enrolment({ personalAmount: null }) as never)
    const { w } = await open()
    await li(w).find('button.secondary').trigger('click')
    await li(w).findAll('button').find((b) => b.text() === t.students.enrol.removeAmount)!.trigger('click')
    await flushPromises()
    expect(studentApi.updateEnrolment).toHaveBeenCalledWith('p1', 's1', 'e1', expect.objectContaining({ personalAmount: null }))
  })

  it('a wrong amount is refused before sending', async () => {
    vi.mocked(studentApi.get).mockResolvedValue(student() as never)
    const { w } = await open()
    await li(w).find('button.secondary').trigger('click')
    await li(w).findAll('input[type=text]')[0]!.setValue('abc')
    await li(w).find('form').trigger('submit')
    await flushPromises()
    expect(studentApi.updateEnrolment).not.toHaveBeenCalled()
    expect(w.text()).toContain(t.students.errors.amountInvalid)
  })

  it('an enrolment an application opened has no end button, only the reason', async () => {
    vi.mocked(studentApi.get).mockResolvedValue(
      student({ source: 'APPLICATION', enrolments: [enrolment({ applicationId: 'app1', source: 'APPLICATION' })] }) as never,
    )
    const { w } = await open()
    expect(li(w).text()).toContain(t.students.enrol.fromApplication)
    expect(li(w).findAll('button').map((b) => b.text())).toEqual([t.students.enrol.edit])
  })

  it('a manual enrolment can be ended', async () => {
    vi.mocked(studentApi.get).mockResolvedValue(student() as never)
    vi.mocked(studentApi.endEnrolment).mockResolvedValue(enrolment({ open: false }) as never)
    const { w } = await open()
    await li(w).findAll('button').find((b) => b.text() === t.students.enrol.endTitle)!.trigger('click')
    await li(w).find('form').trigger('submit')
    await flushPromises()
    expect(studentApi.endEnrolment).toHaveBeenCalledWith('p1', 's1', 'e1', undefined)
  })

  it('delete is offered only for a manual student; for the others the section is not there', async () => {
    vi.mocked(studentApi.get).mockResolvedValue(student() as never)
    const first = await open()
    expect(first.w.text()).toContain(t.students.remove.ruleManual)
    expect(first.w.findAll('.sec-remove button.danger')).toHaveLength(1)
    first.w.unmount()
    document.body.innerHTML = ''

    vi.mocked(studentApi.get).mockResolvedValue(student({ source: 'APPLICATION', appliedViaApp: true }) as never)
    const second = await open()
    expect(second.w.find('.sec-remove').exists()).toBe(false)
    expect(second.w.text()).not.toContain(t.students.remove.title)
  })

  it('deleting asks first, names the student and goes back to the list', async () => {
    vi.mocked(studentApi.get).mockResolvedValue(student() as never)
    vi.mocked(studentApi.remove).mockResolvedValue(undefined as never)
    const { w, router } = await open()
    await w.find('.sec-remove button.danger').trigger('click')
    const dialog = w.find('dialog[open]')
    expect(dialog.text()).toContain(t.students.remove.dialogTitle('Ayşe Yılmaz'))
    expect(dialog.text()).toContain(t.dialog.irreversible)
    expect(studentApi.remove).not.toHaveBeenCalled()
    await dialog.find('button.danger').trigger('click')
    await flushPromises()
    expect(studentApi.remove).toHaveBeenCalledWith('p1', 's1')
    expect(router.currentRoute.value.path).toBe('/panel/students')
  })

  it('saving sends the version; a stale version offers the latest', async () => {
    vi.mocked(studentApi.get).mockResolvedValue(student() as never)
    vi.mocked(studentApi.update).mockRejectedValue(new ApiError(409, 'STALE_VERSION', 'x'))
    const { w } = await open()
    await w.find('input[type=text]').setValue('Ayşegül')
    expect(w.find('.save-bar').exists()).toBe(true)
    await w.findAll('.save-bar button').find((b) => b.text() === t.provider.save)!.trigger('click')
    await flushPromises()
    expect(vi.mocked(studentApi.update).mock.calls[0]![2]).toMatchObject({ version: 2, firstName: 'Ayşegül' })
    expect(w.text()).toContain(t.students.page.stale)
    expect(w.text()).toContain(t.courses.reloadLatest)
  })

  it('the API refusal to make a student passive is said in words', async () => {
    vi.mocked(studentApi.get).mockResolvedValue(student() as never)
    vi.mocked(studentApi.setStatus).mockRejectedValue(new ApiError(409, 'STUDENT_HAS_APPLICATION_ENROLMENTS', 'x'))
    const { w } = await open()
    await w.findAll('button').find((b) => b.text() === t.students.page.makePassive)!.trigger('click')
    await flushPromises()
    expect(studentApi.setStatus).toHaveBeenCalledWith('p1', 's1', 'PASSIVE')
    expect(w.text()).toContain(t.errors.byCode.STUDENT_HAS_APPLICATION_ENROLMENTS)
  })

  it('without STUDENT_MANAGEMENT everything is readable and no write control is shown', async () => {
    plan(false)
    vi.mocked(studentApi.get).mockResolvedValue(student() as never)
    const { w } = await open()
    expect(w.find('[data-test=plan-notice]').exists()).toBe(true)
    expect(w.find('fieldset[disabled]').exists()).toBe(true)
    // the only buttons left are the read-only filter and paging of the Yoklama history (a read on every plan)
    expect(w.findAll('button').filter((b) => !b.element.closest('dialog') && !b.element.closest('[data-test=attendance-history]'))).toHaveLength(0)
    expect(li(w).text()).toContain('900 TL')
  })

  it('a missing student says so', async () => {
    vi.mocked(studentApi.get).mockRejectedValue(new ApiError(404, 'STUDENT_NOT_FOUND', 'x'))
    const { w } = await open()
    expect(w.text()).toContain(t.students.notFoundTitle)
  })
})

describe('Üyeler tab of a course', () => {
  const join = (over: Record<string, unknown> = {}) => ({
    id: 'j1', courseId: 'c1', courseName: 'Piyano', status: 'PENDING', requesterName: 'Veli Kaya', studentFirstName: 'Ali', studentLastName: 'Kaya',
    studentBirthDate: '2016-03-10', studentAge: 10, studentGender: null, studentGrade: null,
    guardian: { firstName: 'Veli', lastName: 'Kaya', phone: '+905320000000', relationship: 'FATHER' }, studentId: null, rejectReason: null,
    createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(), decidedAt: null, expiresAt: '2027-01-14T10:00:00Z',
    suggestedMatches: [
      { studentId: 's9', firstName: 'Ali', lastName: 'Kaya', birthDate: '2016-03-10', status: 'ACTIVE', matchedBy: ['NAME_AND_BIRTH_DATE'], linkedToAccount: false, matchable: true },
    ],
    ...over,
  })
  const code = (over: Record<string, unknown> = {}) => ({
    code: 'K7M2P9QX', expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(), enabled: true, usable: true, createdAt: '', updatedAt: '', ...over,
  })

  async function openTab(courseOver: Record<string, unknown> = {}) {
    const editor = { course: ref({ id: 'c1', name: 'Piyano', status: 'PUBLISHED', hasActiveDiscount: false, discountedPriceAmount: null, ...courseOver }) }
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: page }] })
    await router.push('/panel/courses/c1/members')
    await router.isReady()
    const w = mount(CourseMembersTab, {
      global: { plugins: [router], provide: { [COURSE_EDITOR as symbol]: editor } },
      attachTo: document.body,
    })
    await flushPromises()
    return w
  }
  const button = (w: Awaited<ReturnType<typeof openTab>>, label: string) => w.findAll('button').find((b) => b.text() === label)!

  beforeEach(() => {
    vi.mocked(studentApi.list).mockResolvedValue(pageOf([row()]) as never)
    vi.mocked(courseJoinApi.getCode).mockResolvedValue(code() as never)
    vi.mocked(courseJoinApi.list).mockResolvedValue(pageOf([join()]) as never)
  })

  it('lists the students of the course with links, and asks only for this course', async () => {
    const w = await openTab()
    expect(studentApi.list).toHaveBeenCalledWith('p1', expect.objectContaining({ courseId: 'c1' }))
    expect(w.find('a[href="/panel/students/s1"]').text()).toBe('Ayşe Yılmaz')
    expect(w.get('[data-test=course-students] tbody td').text()).toMatch(/^Ayşe Yılmaz \(\d+\)$/) // the age in brackets, no column
  })

  it('searches, filters, sorts and pages the students of the course', async () => {
    vi.mocked(studentApi.list).mockResolvedValue({ ...pageOf([row()]), totalPages: 3 } as never)
    const w = await openTab()
    const last = () => vi.mocked(studentApi.list).mock.lastCall![1]
    w.findComponent(PagerNav).vm.$emit('update:page', 2)
    await flushPromises()
    expect(last()).toMatchObject({ page: 1 })
    await w.get('#cs-q').setValue('ay')
    await w.get('form[role=search]').trigger('submit')
    await w.get('[data-test=cs-source]').setValue('MANUAL')
    await w.get('[data-test=cs-sort]').setValue('AGE_DESC')
    await flushPromises()
    expect(last()).toMatchObject({ courseId: 'c1', q: 'ay', source: 'MANUAL', sort: 'AGE_DESC', page: 0 })
    await w.get('[data-test=clear-filters]').trigger('click')
    expect(last()).toMatchObject({ q: undefined, source: undefined, sort: 'AGE_DESC' })
  })

  it('shows the code with copy, its end date, the state and the "you give it to the velis" note', async () => {
    const w = await openTab()
    expect(w.find('[data-test=join-code]').text()).toBe('K7M2P9QX')
    expect(w.find('[data-test=code-state]').text()).toBe(t.students.course.stateOn)
    expect(w.text()).toContain(t.students.course.codeIntro)
    expect(t.students.course.codeIntro).toMatch(/siz iletin/)
    expect(button(w, t.students.course.copy)).toBeTruthy()
    expect(button(w, t.students.course.turnOff)).toBeTruthy()
    expect(button(w, t.students.course.renew)).toBeTruthy()
  })

  it('turns the code off and keeps the same end date', async () => {
    vi.mocked(courseJoinApi.saveCode).mockResolvedValue(code({ enabled: false, usable: false }) as never)
    const w = await openTab()
    const before = code().expiresAt.slice(0, 10)
    await button(w, t.students.course.turnOff).trigger('click')
    await flushPromises()
    const body = vi.mocked(courseJoinApi.saveCode).mock.calls[0]![2]
    expect(body.enabled).toBe(false)
    expect(body.expiresAt.slice(0, 10)).toBe(before)
    expect(w.text()).toContain(t.students.course.turnedOff)
  })

  it('renewing asks first because the old code stops working at once', async () => {
    vi.mocked(courseJoinApi.renewCode).mockResolvedValue(code({ code: 'NEWCODE2' }) as never)
    const w = await openTab()
    await button(w, t.students.course.renew).trigger('click')
    expect(courseJoinApi.renewCode).not.toHaveBeenCalled()
    const dialog = w.find('dialog[open]')
    expect(dialog.text()).toContain(t.students.course.renewText)
    await dialog.find('button.danger').trigger('click')
    await flushPromises()
    expect(courseJoinApi.renewCode).toHaveBeenCalledWith('p1', 'c1')
    expect(w.find('[data-test=join-code]').text()).toBe('NEWCODE2')
  })

  it('without a code it asks for an end date (required) and creates one', async () => {
    vi.mocked(courseJoinApi.getCode).mockRejectedValue(new ApiError(404, 'JOIN_CODE_NOT_FOUND', 'x'))
    vi.mocked(courseJoinApi.saveCode).mockResolvedValue(code() as never)
    const w = await openTab()
    expect(w.text()).toContain(t.students.course.codeNone)
    await w.find('section[aria-labelledby=join-code] form').trigger('submit')
    await flushPromises()
    expect(courseJoinApi.saveCode).not.toHaveBeenCalled()
    expect(w.text()).toContain(t.students.errors.expiryRequired)
    const d = new Date()
    d.setDate(d.getDate() + 10)
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    w.findComponent(DateField).vm.$emit('update:modelValue', iso)
    await flushPromises()
    await w.find('section[aria-labelledby=join-code] form').trigger('submit')
    await flushPromises()
    expect(courseJoinApi.saveCode).toHaveBeenCalledWith('p1', 'c1', { expiresAt: expect.any(String), enabled: true })
  })

  it('shows a pending join with the account name, when it was asked, the student and the suggestion', async () => {
    const w = await openTab()
    const item = w.find('[data-test="join-j1"]')
    expect(item.find('h3').text()).toBe('Ali Kaya')
    expect(item.text()).toContain('Veli Kaya')
    expect(item.text()).toContain(t.students.course.matchBy.NAME_AND_BIRTH_DATE)
    expect(item.text()).toContain('İstek zamanı')
    expect(w.text()).toContain(t.students.course.pendingExpire)
  })

  it('says the last day to answer from the join expiresAt, not from the creation day plus 30', async () => {
    vi.mocked(courseJoinApi.list).mockResolvedValue(pageOf([join({ expiresAt: '2027-01-14T10:00:00Z' }), join({ id: 'j2', expiresAt: null })]) as never)
    const w = await openTab()
    expect(w.find('[data-test="join-j1"]').text()).toContain(t.students.course.answerBy('14 Ocak 2027'))
    expect(w.find('[data-test="join-j2"]').text()).not.toContain('tarihine kadar yanıtlayın')
  })

  it('accepts as a new student by default, with no discount tick when the course has none', async () => {
    vi.mocked(courseJoinApi.accept).mockResolvedValue(join({ status: 'ACCEPTED' }) as never)
    const w = await openTab()
    await w.find('[data-test="join-j1"] button.btn:not(.secondary)').trigger('click')
    expect(w.text()).not.toContain(t.students.form.keepDiscount)
    await w.find('[data-test="join-j1"] form').trigger('submit')
    await flushPromises()
    expect(courseJoinApi.accept).toHaveBeenCalledWith('p1', 'j1', {})
    expect(w.text()).toContain(t.students.course.accepted)
  })

  it('accepts by matching an existing student and sends the kept discount only when ticked', async () => {
    vi.mocked(courseJoinApi.accept).mockResolvedValue(join({ status: 'ACCEPTED' }) as never)
    const w = await openTab({ hasActiveDiscount: true, discountedPriceAmount: 1080 })
    await w.find('[data-test="join-j1"] button.btn:not(.secondary)').trigger('click')
    expect(w.text()).toContain(t.students.form.keepDiscount)
    const tick = w.find<HTMLInputElement>('[data-test="join-j1"] form input[type=checkbox]')
    expect(tick.element.checked).toBe(false)
    await tick.setValue(true)
    await w.find('[data-test="join-j1"] input[value=match]').setValue(true)
    await w.find('[data-test="join-j1"] form').trigger('submit')
    await flushPromises()
    expect(courseJoinApi.accept).toHaveBeenCalledWith('p1', 'j1', { studentId: 's9', keepDiscountedPrice: true })
  })

  it('says in words that the discount has ended', async () => {
    vi.mocked(courseJoinApi.accept).mockRejectedValue(new ApiError(409, 'NO_ACTIVE_DISCOUNT', 'x'))
    const w = await openTab({ hasActiveDiscount: true })
    await w.find('[data-test="join-j1"] button.btn:not(.secondary)').trigger('click')
    await w.find('[data-test="join-j1"] form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.errors.byCode.NO_ACTIVE_DISCOUNT)
  })

  it('rejecting asks first and may carry a reason', async () => {
    vi.mocked(courseJoinApi.reject).mockResolvedValue(join({ status: 'REJECTED' }) as never)
    const w = await openTab()
    await w.find('[data-test="join-j1"] button.secondary').trigger('click')
    expect(courseJoinApi.reject).not.toHaveBeenCalled()
    const dialog = w.find('dialog[open]')
    expect(dialog.text()).toContain(t.students.course.rejectTitle('Ali Kaya'))
    await dialog.find('textarea').setValue('Kurs dolu')
    await dialog.find('button.danger').trigger('click')
    await flushPromises()
    expect(courseJoinApi.reject).toHaveBeenCalledWith('p1', 'j1', 'Kurs dolu')
    expect(w.text()).toContain(t.students.course.rejected)
  })

  it('without STUDENT_MANAGEMENT the data is shown with the notice and no write button', async () => {
    plan(false)
    const w = await openTab()
    expect(w.find('[data-test=plan-notice]').exists()).toBe(true)
    expect(w.find('[data-test=join-code]').text()).toBe('K7M2P9QX')
    expect(w.find('[data-test="join-j1"]').exists()).toBe(true)
    expect(w.text()).toContain(t.students.course.planNote)
    const labels = w.findAll('button').filter((b) => !b.element.closest('dialog')).map((b) => b.text())
    for (const label of [t.students.course.accept, t.students.course.reject, t.students.course.turnOff, t.students.course.renew]) {
      expect(labels).not.toContain(label)
    }
  })

  it('an archived course has no code', async () => {
    const w = await openTab({ status: 'ARCHIVED' })
    expect(courseJoinApi.getCode).not.toHaveBeenCalled()
    expect(w.text()).toContain(t.students.course.codeArchived)
  })

  it('the plan refusal of a write is said in words', async () => {
    vi.mocked(courseJoinApi.saveCode).mockRejectedValue(new ApiError(403, 'PLAN_FEATURE_NOT_INCLUDED', 'x'))
    const w = await openTab()
    await button(w, t.students.course.turnOff).trigger('click')
    await flushPromises()
    expect(w.text()).toContain(t.errors.byCode.PLAN_FEATURE_NOT_INCLUDED)
  })
})
