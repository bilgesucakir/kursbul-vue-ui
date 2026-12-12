import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { accountApi } from '@/api/auth'
import { applicationApi } from '@/api/applications'
import { legalApi } from '@/api/legal'
import { searchApi } from '@/api/search'
import { session } from '@/auth/session'
import { setLang, t } from '@/i18n'
import ApplyView from './ApplyView.vue'

vi.mock('@/api/auth', async (orig) => ({ ...(await orig<object>()), accountApi: { get: vi.fn() } }))
vi.mock('@/api/applications', () => ({ applicationApi: { submit: vi.fn() } }))
vi.mock('@/api/legal', () => ({ legalApi: { versions: vi.fn() } }))
vi.mock('@/api/search', () => ({ searchApi: { course: vi.fn(), applyStart: vi.fn() } }))

setLang('tr')

const page = { template: '<div />' }
const versions = {
  terms: { version: 'T1', urlTr: '', urlEn: '' }, privacy: { version: 'P1', urlTr: '', urlEn: '' },
  healthConsent: { version: 'H1', urlTr: '', urlEn: '' }, guardian: { version: 'G1', urlTr: '', urlEn: '' }, cookies: { version: 'C1', urlTr: '', urlEn: '' },
}
const account = (over: Record<string, unknown> = {}) => ({
  id: 'a1', accountType: 'USER', email: 'x@y.z', emailVerified: true, firstName: 'Ayşe', lastName: 'Yılmaz', phone: '+905551112233',
  birthDate: '1990-05-10', status: 'ACTIVE', hasPassword: true, language: 'TR', createdAt: '2026-01-01T00:00:00Z', ...over,
})
const course = (over: Record<string, unknown> = {}) => ({
  id: 'c1', name: 'Voleybol Okulu', type: 'SPORTS', provider: { id: 'p1', name: 'Demo Kulüp', type: 'CLUB' }, ageMin: 8, ageMax: 40,
  gradeMin: null, gradeMax: null, allGradeLevels: false, gender: 'ALL', healthWarnings: null, healthReportRequired: false,
  acceptingApplications: true, badges: { tryoutRequired: false }, ...over,
})

async function mountApply(c: Record<string, unknown> = course(), a: Record<string, unknown> = account()) {
  vi.mocked(searchApi.course).mockResolvedValue(c as never)
  vi.mocked(searchApi.applyStart).mockResolvedValue(undefined as never)
  vi.mocked(accountApi.get).mockResolvedValue(a as never)
  vi.mocked(legalApi.versions).mockResolvedValue(versions as never)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/courses/:id/apply', component: ApplyView }, { path: '/courses', component: page }, { path: '/courses/:id', component: page },
      { path: '/applications', component: page }, { path: '/applications/:id', component: page }, { path: '/panel', component: page },
    ],
  })
  await router.push('/courses/c1/apply')
  await router.isReady()
  const w = mount(ApplyView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { w, router }
}

async function pickBirth(w: ReturnType<typeof mount>, d: number, m: number, y: number) {
  const sel = w.findAll('#apply-birthDate select')
  await sel[0]!.setValue(d)
  await sel[1]!.setValue(m)
  await sel[2]!.setValue(y)
}

beforeEach(() => {
  vi.clearAllMocks()
  session.state.accountId = 'a1'
  session.state.accountType = 'USER'
})

describe('ApplyView', () => {
  it('shows a calm note and no form to a provider manager', async () => {
    const { w } = await mountApply(course(), account({ accountType: 'PROVIDER_MANAGER' }))
    expect(w.find('[data-test=manager-note]').exists()).toBe(true)
    expect(w.find('form').exists()).toBe(false)
    expect(searchApi.applyStart).not.toHaveBeenCalled()
  })

  it('counts "Başvuruya başladı" once when the form opens for a user', async () => {
    await mountApply()
    expect(searchApi.applyStart).toHaveBeenCalledTimes(1)
    expect(searchApi.applyStart).toHaveBeenCalledWith('c1')
  })

  it('shows a calm message with a link back when the course takes no applications', async () => {
    const { w } = await mountApply(course({ acceptingApplications: false }))
    expect(w.find('[data-test=closed]').exists()).toBe(true)
    expect(w.find('form').exists()).toBe(false)
    expect(searchApi.applyStart).not.toHaveBeenCalled()
  })

  it('starts as "Çocuğum", with no consent ticked', async () => {
    const { w } = await mountApply()
    expect((w.find('[data-test=who-CHILD]').element as HTMLInputElement).checked).toBe(true)
    expect((w.find('#apply-privacyConsent input').element as HTMLInputElement).checked).toBe(false)
  })

  it('Kendim fills names and birth date from the account and locks them', async () => {
    const { w } = await mountApply()
    await w.find('[data-test=who-SELF]').setValue(true)
    expect((w.find('[data-test=firstName]').element as HTMLInputElement).value).toBe('Ayşe')
    expect((w.find('[data-test=firstName]').element as HTMLInputElement).readOnly).toBe(true)
    expect((w.find('[data-test=lastName]').element as HTMLInputElement).value).toBe('Yılmaz')
    expect(w.find('[data-test=birthDate-locked]').exists()).toBe(true)
    await w.find('[data-test=who-OTHER]').setValue(true)
    expect((w.find('[data-test=firstName]').element as HTMLInputElement).value).toBe('')
    expect((w.find('[data-test=firstName]').element as HTMLInputElement).readOnly).toBe(false)
  })

  it('shows the guardian block only under 18, pre-filled from the account', async () => {
    const { w } = await mountApply()
    expect(w.find('[data-test=guardian]').exists()).toBe(false)
    const year = new Date().getFullYear() - 10
    await pickBirth(w, 1, 1, year)
    expect(w.find('[data-test=guardian]').exists()).toBe(true)
    expect((w.find('[data-test=guardianFirstName]').element as HTMLInputElement).value).toBe('Ayşe')
    expect(w.find('[data-test=guardian-consent]').exists()).toBe(true)
    await pickBirth(w, 1, 1, new Date().getFullYear() - 30)
    expect(w.find('[data-test=guardian]').exists()).toBe(false)
  })

  it('asks the grade only for Eğitim', async () => {
    const sports = await mountApply()
    expect(sports.w.find('[data-test=grade]').exists()).toBe(false)
    const edu = await mountApply(course({ type: 'EDUCATION', gradeMin: 5, gradeMax: 8 }))
    expect(edu.w.find('[data-test=grade]').exists()).toBe(true)
  })

  it('asks the health consent only once there is health data, and height/weight only for Sporlar', async () => {
    const { w } = await mountApply()
    expect(w.find('[data-test=health-consent]').exists()).toBe(false)
    await w.find('[data-test=height]').setValue('150')
    expect(w.find('[data-test=health-consent]').exists()).toBe(true)
    expect((w.find('#apply-healthConsent input').element as HTMLInputElement).checked).toBe(false)
    await w.find('[data-test=height]').setValue('')
    expect(w.find('[data-test=health-consent]').exists()).toBe(false)
    await w.find('[data-test=support-needs]').setValue(true)
    expect(w.find('[data-test=health-consent]').exists()).toBe(true)

    const edu = await mountApply(course({ type: 'EDUCATION' }))
    expect(edu.w.find('[data-test=height]').exists()).toBe(false)
  })

  it('shows the health warnings with a tick, and says Kursbul never stores the report', async () => {
    const { w } = await mountApply(course({ healthWarnings: 'Kalp hastaları dikkat', healthReportRequired: true }))
    expect(w.find('[data-test=health-warnings]').text()).toContain('Kalp hastaları dikkat')
    expect(w.find('[data-test=warnings-ack]').exists()).toBe(true)
    expect(w.find('[data-test=health-report]').text()).toBe(t.apply.healthReport)
  })

  it('says what is missing at every empty required field, with no banner, and sends nothing', async () => {
    const { w } = await mountApply()
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(applicationApi.submit).not.toHaveBeenCalled()
    expect(w.text()).not.toContain(t.validation.fixFields)
    // names, birth date, gender and the privacy consent each show their own red message
    expect(w.find('#apply-firstName .form-field-error').exists()).toBe(true)
    expect(w.find('#apply-lastName .form-field-error').exists()).toBe(true)
    expect(w.find('[data-test=birthDate-error]').text()).toBe(t.validation.birthDateRequiredOther)
    expect(w.find('#apply-birthDate select').attributes('aria-invalid')).toBe('true')
    expect(w.find('#apply-gender .err').text()).toBe(t.apply.errors.genderRequired)
    expect(w.find('#apply-privacyConsent .err').text()).toBe(t.apply.errors.privacyConsent)
    // the focus moves to the first wrong field
    expect(document.activeElement).toBe(w.find('[data-test=firstName]').element)
  })

  it('an age outside the course range is a red error at the birth date, the range stays as a hint', async () => {
    const { w } = await mountApply()
    await pickBirth(w, 1, 1, new Date().getFullYear() - 30 - 20)
    expect(w.find('[data-test=birthDate-error]').text()).toBe('Girilen yaş bu kursa uygun değil.')
    expect(w.text()).toContain(t.apply.ageRuleBetween(8, 40))
  })

  it('names the legal text as the link inside the consent sentence, with no version on the form', async () => {
    const { w } = await mountApply()
    const box = w.find('#apply-privacyConsent')
    expect(box.find('label').text()).toBe('Aydınlatma Metni’ni okudum.')
    const link = box.find('[data-test=consent-link]')
    expect(link.text()).toBe('Aydınlatma Metni')
    expect(link.attributes('target')).toBe('_blank')
    expect(w.text()).not.toContain('Sürüm')
  })

  async function fillAdult(w: ReturnType<typeof mount>) {
    await w.find('[data-test=who-SELF]').setValue(true)
    await w.find('[data-test=gender-FEMALE]').setValue(true)
    await w.find('#apply-privacyConsent input').setValue(true)
  }

  it('sends the application and goes to its page', async () => {
    vi.mocked(applicationApi.submit).mockResolvedValue({ id: 'app-9' } as never)
    const { w, router } = await mountApply()
    await fillAdult(w)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(applicationApi.submit).toHaveBeenCalledTimes(1)
    const [accountId, body] = vi.mocked(applicationApi.submit).mock.calls[0]!
    expect(accountId).toBe('a1')
    expect(body).toMatchObject({ relationship: 'SELF', consents: { privacyNoticeVersion: 'P1' } })
    expect(body.guardian).toBeUndefined()
    expect(body.health).toBeUndefined()
    expect(router.currentRoute.value.path).toBe('/applications/app-9')
  })

  it('DUPLICATE_APPLICATION links to Başvurularım', async () => {
    vi.mocked(applicationApi.submit).mockRejectedValue(new ApiError(409, 'DUPLICATE_APPLICATION', 'x'))
    const { w } = await mountApply()
    await fillAdult(w)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[data-test=duplicate]').text()).toBe(t.apply.duplicate)
    expect(w.find('[data-test=duplicate-link]').attributes('href')).toBe('/applications')
  })

  it('APPLICATION_LIMIT_REACHED says the wait in words', async () => {
    vi.mocked(applicationApi.submit).mockRejectedValue(new ApiError(429, 'APPLICATION_LIMIT_REACHED', 'x', 7200))
    const { w } = await mountApply()
    await fillAdult(w)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.apply.limit(t.apply.wait.hours(2)))
  })

  it('LEGAL_VERSION_OUTDATED reloads the versions and unticks the consents', async () => {
    vi.mocked(applicationApi.submit).mockRejectedValue(new ApiError(409, 'LEGAL_VERSION_OUTDATED', 'x'))
    const { w } = await mountApply()
    await fillAdult(w)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(legalApi.versions).toHaveBeenCalledTimes(2)
    expect(w.text()).toContain(t.apply.outdated)
    expect((w.find('#apply-privacyConsent input').element as HTMLInputElement).checked).toBe(false)
  })

  it('COURSE_NOT_ACCEPTING_APPLICATIONS turns the form into the calm message', async () => {
    vi.mocked(applicationApi.submit).mockRejectedValue(new ApiError(409, 'COURSE_NOT_ACCEPTING_APPLICATIONS', 'x'))
    const { w } = await mountApply()
    await fillAdult(w)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[data-test=closed]').exists()).toBe(true)
  })
})
