import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { accountApi } from '@/api/auth'
import { courseJoinUserApi } from '@/api/courseJoins'
import { legalApi } from '@/api/legal'
import { takeFlash } from '@/auth/flash'
import { session } from '@/auth/session'
import { setLang } from '@/i18n'
import { router as appRouter } from '@/router'
import JoinCourseView from './JoinCourseView.vue'

// Never a real server: the API modules are replaced.
vi.mock('@/api/auth', () => ({
  authApi: { refresh: vi.fn(), logout: vi.fn(), login: vi.fn() },
  accountApi: { get: vi.fn() },
}))
vi.mock('@/api/courseJoins', () => ({ courseJoinUserApi: { lookup: vi.fn(), create: vi.fn() } }))
vi.mock('@/api/legal', () => ({ legalApi: { versions: vi.fn() } }))

setLang('tr')

const page = { template: '<div />' }
const found = (over: Record<string, unknown> = {}) => ({
  courseId: 'c1', courseName: 'Voleybol', providerName: 'Demo Kulüp', courseType: 'SPORTS', lessonFormat: 'GROUP', ageMin: null, ageMax: null,
  gender: 'ALL', genderRequired: false, gradeRequired: false, gradeMin: null, gradeMax: null, allGradeLevels: false, ...over,
})

beforeEach(() => {
  vi.clearAllMocks()
  takeFlash()
  session.state.accountId = 'acc-1'
  session.state.accountType = 'USER'
  vi.mocked(accountApi.get).mockResolvedValue({ firstName: 'Ayşe', lastName: 'Kaya', phone: '+905321234567' } as never)
  vi.mocked(legalApi.versions).mockResolvedValue({ privacy: { version: 'p1' }, guardian: { version: 'g1' } } as never)
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/my-courses/join', component: JoinCourseView }, { path: '/my-courses', component: page }],
  })
  await router.push('/my-courses/join')
  await router.isReady()
  const w = mount(JoinCourseView, { global: { plugins: [router] } })
  await flushPromises()
  return { w, router }
}

describe('Davet kodu ile katıl', () => {
  it('sends the code trimmed, upper case and without spaces or dashes in the body, then shows the course', async () => {
    vi.mocked(courseJoinUserApi.lookup).mockResolvedValue(found() as never)
    const { w } = await mountView()
    await w.find('[data-test=code]').setValue(' k7m2-pq 9x ')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(courseJoinUserApi.lookup).toHaveBeenCalledWith('acc-1', 'K7M2PQ9X')
    expect(w.find('h1').text()).toBe('Voleybol')
    expect(w.find('[data-test=course-info]').text()).toBe('Demo Kulüp')
  })

  it('does not look up a string that cannot be a code', async () => {
    const { w } = await mountView()
    await w.find('[data-test=code]').setValue('abc')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(courseJoinUserApi.lookup).not.toHaveBeenCalled()
    expect(w.text()).toContain('8 harf ya da rakam')
  })

  it('says one generic message for a wrong code', async () => {
    vi.mocked(courseJoinUserApi.lookup).mockRejectedValue(new ApiError(404, 'JOIN_CODE_NOT_FOUND', ''))
    const { w } = await mountView()
    await w.find('[data-test=code]').setValue('K7M2PQ9X')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain('Bu kod geçerli değil.')
    expect(w.find('[data-test=firstName]').exists()).toBe(false)
  })

  it('asks gender and grade only when the lookup says so, and the guardian only under 18', async () => {
    vi.mocked(courseJoinUserApi.lookup).mockResolvedValue(found() as never)
    const { w } = await mountView()
    await w.find('[data-test=code]').setValue('K7M2PQ9X')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[data-test=gender-block]').exists()).toBe(false)
    expect(w.find('[data-test=grade]').exists()).toBe(false)
    expect(w.find('[data-test=guardian]').exists()).toBe(false)
  })

  it('shows gender and grade when asked, sends the join without health data and goes to Kurslarım', async () => {
    vi.mocked(courseJoinUserApi.lookup).mockResolvedValue(found({ genderRequired: true, gender: 'FEMALE' }) as never)
    vi.mocked(courseJoinUserApi.create).mockResolvedValue({} as never)
    const { w, router } = await mountView()
    await w.find('[data-test=code]').setValue('K7M2PQ9X')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[data-test=gender-block]').exists()).toBe(true)
    await w.find('[data-test=firstName]').setValue('Elif')
    await w.find('[data-test=lastName]').setValue('Kaya')
    await w.find('[data-test=gender-FEMALE]').setValue(true)
    // an adult birth date: set through the model of the date select
    const selects = w.findAll('#join-birthDate select')
    await selects[0]!.setValue('4')
    await selects[1]!.setValue('3')
    await selects[2]!.setValue(String(new Date().getFullYear() - 30))
    await w.find('[data-test=privacy-consent] input').setValue(true)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(courseJoinUserApi.create).toHaveBeenCalledTimes(1)
    const body = vi.mocked(courseJoinUserApi.create).mock.calls[0]![1]
    expect(body.code).toBe('K7M2PQ9X')
    expect(body.student.gender).toBe('FEMALE')
    expect(body.guardian).toBeUndefined()
    expect(body).not.toHaveProperty('health')
    expect(router.currentRoute.value.path).toBe('/my-courses')
    expect(takeFlash()).toBe('joinSent')
  })

  it('opts in to Design 3.0: the route meta, the theme, the navy band and the info box', async () => {
    expect(appRouter.getRoutes().find((r) => r.name === 'myCourseJoin')?.meta.design3).toBe(true)
    const { w } = await mountView()
    expect(w.find('.d3-theme').exists()).toBe(true)
    expect(w.find('.band h1').text()).toBe('Davet kodu ile katıl')
    expect(w.find('[data-test=lead]').exists()).toBe(true)
    expect(w.find('[data-test=back]').attributes('href')).toBe('/my-courses')
    expect(w.find('[data-test=join-info]').exists()).toBe(true)
    expect(w.findAll('[data-test=join-point]')).toHaveLength(3)
    expect(w.find('[data-test=join-info]').text()).toContain('Kurs alanında')
  })

  it('shows the course name on the band and drops the info box once the code is found', async () => {
    vi.mocked(courseJoinUserApi.lookup).mockResolvedValue(found() as never)
    const { w } = await mountView()
    await w.find('[data-test=code]').setValue('K7M2PQ9X')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('.band h1').text()).toBe('Voleybol')
    expect(w.find('[data-test=join-info]').exists()).toBe(false)
  })
})
