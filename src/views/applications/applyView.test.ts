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
  acceptingApplications: true, badges: { tryoutRequired: false }, branch: null, customBranchName: null,
  schedule: [{ dayOfWeek: 2, startTime: '17:00:00', endTime: '18:30:00' }],
  free: false, priceAmount: 1200, billingPeriod: 'MONTHLY', hasActiveDiscount: false, discountType: null, discountValue: null,
  discountedPriceAmount: null, discountEndsAt: null, ...over,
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

type W = ReturnType<typeof mount>

async function pickBirth(w: W, d: number, m: number, y: number) {
  const sel = w.findAll('#apply-birthDate select')
  await sel[0]!.setValue(d)
  await sel[1]!.setValue(m)
  await sel[2]!.setValue(y)
}

/** Devam (or Başvur on the last step): the form's own submit, as Enter or the button does it. */
async function devam(w: W) {
  await w.find('form').trigger('submit')
  await flushPromises()
}

const stepOf = (w: W) => w.find('[data-step]').attributes('data-step')

/** Someone else's child under 18: Kim için, then the names, the birth date and the gender. Ends on the Veli step. */
async function toGuardian(w: W) {
  await devam(w)
  await w.find('[data-test=firstName]').setValue('Deniz')
  await w.find('[data-test=lastName]').setValue('Yılmaz')
  await pickBirth(w, 1, 1, new Date().getFullYear() - 10)
  await w.find('[data-test=gender-FEMALE]').setValue(true)
  await devam(w)
}

/** "Kendim": the account's own details fill in; only the gender is asked. Ends on Sağlık (an adult has no Veli step). */
async function toHealth(w: W) {
  await w.find('[data-test=who-SELF]').setValue(true)
  await devam(w)
  await w.find('[data-test=gender-FEMALE]').setValue(true)
  await devam(w)
}

async function toConsent(w: W) {
  await toHealth(w)
  await devam(w)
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
    expect(w.find('[data-test=steps]').exists()).toBe(false)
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

  it('Design 3.0: the route opts in with design3 and the page wears the theme', async () => {
    const { router } = await import('@/router')
    expect(router.getRoutes().find((r) => r.name === 'courseApply')?.meta.design3).toBe(true)
    const { w } = await mountApply()
    expect(w.find('.d3-theme.d3-page').exists()).toBe(true)
    expect(w.find('h1').text()).toBe(t.apply.title)
    expect(w.find('[data-test=course-name]').text()).toBe('Voleybol Okulu')
    expect(w.find('[data-test=back-to-course]').attributes('href')).toBe('/courses/c1')
  })

  it('opens on "Kim için" as "Çocuğum", with the five steps, a step text, a tip and the course summary; no consent is on screen yet', async () => {
    const { w } = await mountApply()
    expect(stepOf(w)).toBe('who')
    expect((w.find('[data-test=who-CHILD]').element as HTMLInputElement).checked).toBe(true)
    expect(w.findAll('[data-test=steps] li').map((li) => li.find('.name').text())).toEqual(['Kim için', 'Kursiyer', 'Veli', 'Sağlık', 'Onay'])
    expect(w.find('[data-test=progress]').text()).toContain('Adım 1 / 5: Kim için')
    expect(w.find('[data-test=progress]').text()).not.toContain('adım daha') // no steps-left counter (owner, 2026-12-18)
    expect(w.find('[data-test=steps] [aria-current=step]').text()).toContain('Kim için')
    expect(w.find('[data-test=tip]').text()).toContain(t.apply.tips.who!.title)
    expect(w.find('[data-test=summary]').text()).toContain('Voleybol Okulu')
    expect(w.find('[data-test=summary]').text()).toContain('Demo Kulüp')
    expect(w.find('[data-test=summary]').text()).toContain('Salı 17:00–18:30')
    expect(w.find('#apply-privacyConsent').exists()).toBe(false)
    expect(w.find('[data-test=prev]').exists()).toBe(false)
  })

  it('says the tryout in the first step when the course has a selection', async () => {
    const { w } = await mountApply(course({ badges: { tryoutRequired: true } }))
    expect(w.find('[data-test=tryout-note]').text()).toBe(t.apply.tryoutNote)
  })

  it('Devam moves on and focus goes to the new step heading, the tip changes with the step', async () => {
    const { w } = await mountApply()
    await devam(w)
    expect(stepOf(w)).toBe('person')
    expect(w.find('[data-test=step-title]').text()).toBe(t.apply.applicantTitle)
    expect(document.activeElement).toBe(w.find('#apply-step-title').element)
    expect(w.find('[data-test=progress]').text()).toContain('Adım 2 / 5: Kursiyer')
    expect(w.find('[data-test=tip]').text()).toContain(t.apply.tips.person!.title)
    expect(w.find('[data-test=step-who] button').attributes('aria-label')).toBe('1. adım: Kim için, tamamlandı')
  })

  it('Kendim fills names and birth date from the account and locks them', async () => {
    const { w } = await mountApply()
    await w.find('[data-test=who-SELF]').setValue(true)
    await devam(w)
    expect((w.find('[data-test=firstName]').element as HTMLInputElement).value).toBe('Ayşe')
    expect((w.find('[data-test=firstName]').element as HTMLInputElement).readOnly).toBe(true)
    expect((w.find('[data-test=lastName]').element as HTMLInputElement).value).toBe('Yılmaz')
    expect(w.find('[data-test=birthDate-locked]').exists()).toBe(true)
    await w.find('[data-test=prev]').trigger('click')
    await w.find('[data-test=who-OTHER]').setValue(true)
    await devam(w)
    expect((w.find('[data-test=firstName]').element as HTMLInputElement).value).toBe('')
    expect((w.find('[data-test=firstName]').element as HTMLInputElement).readOnly).toBe(false)
  })

  it('Devam is blocked by the wrong fields of the step, each says what is wrong, no banner, the first gets the focus', async () => {
    const { w } = await mountApply()
    await devam(w)
    expect(stepOf(w)).toBe('person')
    await devam(w)
    expect(stepOf(w)).toBe('person')
    expect(w.text()).not.toContain(t.validation.fixFields)
    expect(w.find('#apply-firstName .form-field-error').exists()).toBe(true)
    expect(w.find('#apply-lastName .form-field-error').exists()).toBe(true)
    expect(w.find('[data-test=birthDate-error]').text()).toBe(t.validation.birthDateRequiredOther)
    expect(w.find('#apply-birthDate select').attributes('aria-invalid')).toBe('true')
    expect(w.find('#apply-gender .err').text()).toBe(t.apply.errors.genderRequired)
    expect(document.activeElement).toBe(w.find('[data-test=firstName]').element)
    // only this step is checked: nothing of the later steps is on screen or said
    expect(w.find('#apply-privacyConsent').exists()).toBe(false)
    expect(w.text()).not.toContain(t.apply.errors.privacyConsent)
    // a fixed field loses its message at once
    await w.find('[data-test=firstName]').setValue('Deniz')
    expect(w.find('#apply-firstName .form-field-error').exists()).toBe(false)
  })

  it('shows the Veli step only under 18, pre-filled from the account', async () => {
    const { w } = await mountApply()
    await toGuardian(w)
    expect(stepOf(w)).toBe('guardian')
    expect(w.find('[data-test=guardian]').exists()).toBe(true)
    expect((w.find('[data-test=guardianFirstName]').element as HTMLInputElement).value).toBe('Ayşe')
    expect(w.find('[data-test=progress]').text()).toContain('Adım 3 / 5: Veli')
    // the guardian consent is with the other consents, on the last step
    await w.find('[data-test=guardianRelationship]').setValue('MOTHER')
    await devam(w)
    await devam(w)
    expect(stepOf(w)).toBe('consent')
    expect(w.find('[data-test=guardian-consent]').exists()).toBe(true)
  })

  it('the Veli step needs its fields before Devam', async () => {
    const { w } = await mountApply()
    await toGuardian(w)
    await w.find('[data-test=guardianFirstName]').setValue('')
    await devam(w)
    expect(stepOf(w)).toBe('guardian')
    expect(w.find('#apply-guardianFirstName .form-field-error').exists()).toBe(true)
    expect(w.find('#apply-guardianPhone .form-field-error').exists()).toBe(false)
    expect(w.find('#apply-guardianRelationship .form-field-error').text()).toBe(t.apply.errors.guardianRelationshipRequired)
  })

  it('skips the Veli step for an adult applying for themself, and for an adult someone else applies for', async () => {
    const self = await mountApply()
    await toHealth(self.w)
    expect(stepOf(self.w)).toBe('health')
    expect(self.w.findAll('[data-test=steps] li')).toHaveLength(4)
    expect(self.w.find('[data-test=step-guardian]').exists()).toBe(false)
    expect(self.w.find('[data-test=progress]').text()).toContain('Adım 3 / 4: Sağlık')

    const other = await mountApply()
    await devam(other.w)
    await other.w.find('[data-test=firstName]').setValue('Deniz')
    await other.w.find('[data-test=lastName]').setValue('Yılmaz')
    await pickBirth(other.w, 1, 1, new Date().getFullYear() - 30)
    await other.w.find('[data-test=gender-MALE]').setValue(true)
    await devam(other.w)
    expect(stepOf(other.w)).toBe('health')
  })

  it('Geri keeps what was typed, and a done step in the bar goes back too', async () => {
    const { w } = await mountApply()
    await toGuardian(w)
    await w.find('[data-test=guardianFirstName]').setValue('Zeynep')
    await w.find('[data-test=prev]').trigger('click')
    await flushPromises()
    expect(stepOf(w)).toBe('person')
    expect(document.activeElement).toBe(w.find('#apply-step-title').element)
    expect((w.find('[data-test=firstName]').element as HTMLInputElement).value).toBe('Deniz')
    expect((w.find('[data-test=gender-FEMALE]').element as HTMLInputElement).checked).toBe(true)
    const selects = w.findAll('#apply-birthDate select').map((s) => (s.element as HTMLSelectElement).value)
    expect(selects).toEqual(['1', '1', String(new Date().getFullYear() - 10)])
    await devam(w)
    expect((w.find('[data-test=guardianFirstName]').element as HTMLInputElement).value).toBe('Zeynep')
    await w.find('[data-test=step-who] button').trigger('click')
    expect(stepOf(w)).toBe('who')
  })

  it('changing the birth date to an adult takes the Veli step out of the bar', async () => {
    const { w } = await mountApply()
    await toGuardian(w)
    await w.find('[data-test=prev]').trigger('click')
    await pickBirth(w, 1, 1, new Date().getFullYear() - 30)
    expect(w.find('[data-test=step-guardian]').exists()).toBe(false)
    await devam(w)
    expect(stepOf(w)).toBe('health')
  })

  it('asks the grade only for Eğitim', async () => {
    const sports = await mountApply()
    await devam(sports.w)
    expect(sports.w.find('[data-test=grade]').exists()).toBe(false)
    const edu = await mountApply(course({ type: 'EDUCATION', gradeMin: 5, gradeMax: 8 }))
    await devam(edu.w)
    expect(edu.w.find('[data-test=grade]').exists()).toBe(true)
  })

  it('an age outside the course range is a red error at the birth date, the range stays as a hint', async () => {
    const { w } = await mountApply()
    await devam(w)
    await pickBirth(w, 1, 1, new Date().getFullYear() - 30 - 20)
    expect(w.find('[data-test=birthDate-error]').text()).toBe('Girilen yaş bu kursa uygun değil.')
    expect(w.text()).toContain(t.apply.ageRuleBetween(8, 40))
  })

  it('asks the health consent only once there is health data, and height/weight only for Sporlar', async () => {
    const { w } = await mountApply()
    await toHealth(w)
    expect(stepOf(w)).toBe('health')
    expect(w.find('[data-test=health-consent]').exists()).toBe(false)
    await w.find('[data-test=height]').setValue('150')
    expect(w.find('[data-test=health-consent]').exists()).toBe(true)
    expect((w.find('#apply-healthConsent input').element as HTMLInputElement).checked).toBe(false)
    await w.find('[data-test=height]').setValue('')
    expect(w.find('[data-test=health-consent]').exists()).toBe(false)
    await w.find('[data-test=support-needs]').setValue(true)
    expect(w.find('[data-test=health-consent]').exists()).toBe(true)

    const edu = await mountApply(course({ type: 'EDUCATION' }))
    await toHealth(edu.w)
    expect(edu.w.find('[data-test=height]').exists()).toBe(false)
  })

  it('Devam on Sağlık is blocked by health data without its consent, and by height without weight', async () => {
    const { w } = await mountApply()
    await toHealth(w)
    await w.find('[data-test=height]').setValue('150')
    await devam(w)
    expect(stepOf(w)).toBe('health')
    expect(w.find('#apply-weight .form-field-error').text()).toBe(t.apply.errors.bodyBoth)
    expect(w.find('#apply-healthConsent .err').text()).toBe(t.apply.errors.healthConsent)
    await w.find('[data-test=weight]').setValue('40')
    await w.find('#apply-healthConsent input').setValue(true)
    await devam(w)
    expect(stepOf(w)).toBe('consent')
  })

  it('shows the health warnings with a tick that Devam needs, and says Kursbul never stores the report', async () => {
    const { w } = await mountApply(course({ healthWarnings: 'Kalp hastaları dikkat', healthReportRequired: true }))
    await toHealth(w)
    expect(w.find('[data-test=health-warnings]').text()).toContain('Kalp hastaları dikkat')
    expect(w.find('[data-test=warnings-ack]').exists()).toBe(true)
    expect(w.find('[data-test=health-report]').text()).toBe(t.apply.healthReport)
    await devam(w)
    expect(stepOf(w)).toBe('health')
    expect(w.find('#apply-warningsAck .err').text()).toBe(t.apply.errors.warningsAck)
    await w.find('#apply-warningsAck input').setValue(true)
    await devam(w)
    expect(stepOf(w)).toBe('consent')
  })

  it('Onay gives a summary of the answers with a Düzenle back to each step, and the data stays', async () => {
    const { w } = await mountApply()
    await toConsent(w)
    expect(stepOf(w)).toBe('consent')
    expect(w.find('[data-test=progress]').text()).toContain('Adım 4 / 4')
    const review = w.find('[data-test=review]')
    expect(review.find('[data-test=review-who]').text()).toContain(t.apply.who.SELF)
    expect(review.find('[data-test=review-person]').text()).toContain('Ayşe Yılmaz')
    expect(review.find('[data-test=review-person]').text()).toContain('10 Mayıs 1990')
    expect(review.find('[data-test=review-person]').text()).toContain(t.apply.genders.FEMALE)
    expect(review.find('[data-test=review-health]').text()).toContain(t.apply.review.healthNone)
    expect(review.find('[data-test=review-guardian]').exists()).toBe(false)
    expect(review.find('[data-test=edit-person]').attributes('aria-label')).toBe('Düzenle: Kursiyer')
    await review.find('[data-test=edit-person]').trigger('click')
    expect(stepOf(w)).toBe('person')
    expect(document.activeElement).toBe(w.find('#apply-step-title').element)
    expect((w.find('[data-test=gender-FEMALE]').element as HTMLInputElement).checked).toBe(true)
  })

  it('the summary names the guardian of a child', async () => {
    const { w } = await mountApply()
    await toGuardian(w)
    await w.find('[data-test=guardianRelationship]').setValue('FATHER')
    await devam(w)
    await devam(w)
    expect(w.find('[data-test=review-guardian]').text()).toContain('Ayşe Yılmaz')
    expect(w.find('[data-test=review-guardian]').text()).toContain(t.appView.relationships.FATHER)
    expect(w.find('[data-test=review-person]').text()).toContain('Deniz Yılmaz')
  })

  it('says what is missing on the last step: the privacy consent, with no banner, and sends nothing', async () => {
    const { w } = await mountApply()
    await toConsent(w)
    await devam(w)
    expect(applicationApi.submit).not.toHaveBeenCalled()
    expect(w.text()).not.toContain(t.validation.fixFields)
    expect(w.find('#apply-privacyConsent .err').text()).toBe(t.apply.errors.privacyConsent)
  })

  it('names the legal text as the link inside the consent sentence, with no version on the form', async () => {
    const { w } = await mountApply()
    await toConsent(w)
    const box = w.find('#apply-privacyConsent')
    expect(box.find('label').text()).toBe('Aydınlatma Metni’ni okudum.')
    const link = box.find('[data-test=consent-link]')
    expect(link.text()).toBe('Aydınlatma Metni')
    expect(link.attributes('target')).toBe('_blank')
    expect(w.text()).not.toContain('Sürüm')
    expect((box.find('input').element as HTMLInputElement).checked).toBe(false)
  })

  async function fillAdult(w: W) {
    await toConsent(w)
    await w.find('#apply-privacyConsent input').setValue(true)
  }

  it('sends the application and goes to its page', async () => {
    vi.mocked(applicationApi.submit).mockResolvedValue({ id: 'app-9' } as never)
    const { w, router } = await mountApply()
    await fillAdult(w)
    await devam(w)
    expect(applicationApi.submit).toHaveBeenCalledTimes(1)
    const [accountId, body] = vi.mocked(applicationApi.submit).mock.calls[0]!
    expect(accountId).toBe('a1')
    expect(body).toMatchObject({ relationship: 'SELF', consents: { privacyNoticeVersion: 'P1' } })
    expect(body.guardian).toBeUndefined()
    expect(body.health).toBeUndefined()
    expect(router.currentRoute.value.path).toBe('/applications/app-9')
  })

  it('sends the guardian, the body and the note of a child, step by step', async () => {
    vi.mocked(applicationApi.submit).mockResolvedValue({ id: 'app-10' } as never)
    const { w } = await mountApply()
    await toGuardian(w)
    await w.find('[data-test=guardianRelationship]').setValue('MOTHER')
    await devam(w)
    await w.find('[data-test=height]').setValue('140')
    await w.find('[data-test=weight]').setValue('35')
    await w.find('#apply-healthConsent input').setValue(true)
    await devam(w)
    await w.find('[data-test=notes]').setValue('Salı 17:15’te gelebiliriz.')
    await w.find('#apply-privacyConsent input').setValue(true)
    await w.find('#apply-guardianConsent input').setValue(true)
    await devam(w)
    expect(applicationApi.submit).toHaveBeenCalledTimes(1)
    const body = vi.mocked(applicationApi.submit).mock.calls[0]![1]
    expect(body).toMatchObject({
      relationship: 'CHILD',
      applicant: { firstName: 'Deniz', lastName: 'Yılmaz', gender: 'FEMALE' },
      guardian: { firstName: 'Ayşe', lastName: 'Yılmaz', relationship: 'MOTHER' },
      notes: 'Salı 17:15’te gelebiliriz.',
      consents: { privacyNoticeVersion: 'P1', guardianVersion: 'G1', healthConsentVersion: 'H1' },
    })
    expect(body.health).toBeDefined()
  })

  it('DUPLICATE_APPLICATION links to Başvurularım', async () => {
    vi.mocked(applicationApi.submit).mockRejectedValue(new ApiError(409, 'DUPLICATE_APPLICATION', 'x'))
    const { w } = await mountApply()
    await fillAdult(w)
    await devam(w)
    expect(w.find('[data-test=duplicate]').text()).toBe(t.apply.duplicate)
    expect(w.find('[data-test=duplicate-link]').attributes('href')).toBe('/applications')
  })

  it('APPLICATION_LIMIT_REACHED says the wait in words', async () => {
    vi.mocked(applicationApi.submit).mockRejectedValue(new ApiError(429, 'APPLICATION_LIMIT_REACHED', 'x', 7200))
    const { w } = await mountApply()
    await fillAdult(w)
    await devam(w)
    expect(w.text()).toContain(t.apply.limit(t.apply.wait.hours(2)))
  })

  it('LEGAL_VERSION_OUTDATED reloads the versions and unticks the consents', async () => {
    vi.mocked(applicationApi.submit).mockRejectedValue(new ApiError(409, 'LEGAL_VERSION_OUTDATED', 'x'))
    const { w } = await mountApply()
    await fillAdult(w)
    await devam(w)
    expect(legalApi.versions).toHaveBeenCalledTimes(2)
    expect(w.text()).toContain(t.apply.outdated)
    expect((w.find('#apply-privacyConsent input').element as HTMLInputElement).checked).toBe(false)
  })

  it('COURSE_NOT_ACCEPTING_APPLICATIONS turns the form into the calm message', async () => {
    vi.mocked(applicationApi.submit).mockRejectedValue(new ApiError(409, 'COURSE_NOT_ACCEPTING_APPLICATIONS', 'x'))
    const { w } = await mountApply()
    await fillAdult(w)
    await devam(w)
    expect(w.find('[data-test=closed]').exists()).toBe(true)
  })

  it('an API error that belongs to a field takes the person to the step that holds it and says it there', async () => {
    vi.mocked(applicationApi.submit).mockRejectedValue(new ApiError(422, 'GENDER_MISMATCH', 'x'))
    const { w } = await mountApply()
    await fillAdult(w)
    await devam(w)
    expect(stepOf(w)).toBe('person')
    expect(w.find('#apply-gender .err').text()).toBe(t.apply.codes.GENDER_MISMATCH)
  })
})
