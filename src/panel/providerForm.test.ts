import { describe, expect, it } from 'vitest'
import type { Provider, WeekdayName } from '@/api/types'
import { setLang, t } from '@/i18n'
import {
  allowsKeyPeople,
  emptyKeyPerson,
  emptyProviderForm,
  fieldForProviderErrorCode,
  formToRequest,
  isValidUrl,
  providerToForm,
  validateNewProvider,
  validateProvider,
} from './providerForm'
import { startHours } from './workingHours'

setLang('tr')

function valid() {
  const f = emptyProviderForm('CLUB')
  f.name = 'Demo Voleybol Kulübü'
  f.email = 'info@ornek.com'
  return f
}

describe('isValidUrl', () => {
  it('accepts http(s) addresses with a host', () => {
    expect(isValidUrl('https://ornek.com')).toBe(true)
    expect(isValidUrl('http://ornek.com/sayfa?x=1')).toBe(true)
  })
  it('refuses other schemes, spaces, user:pass@ and non-ASCII', () => {
    for (const bad of ['javascript:alert(1)', 'ornek.com', '//ornek.com', 'https://a b.com', 'https://u:p@ornek.com', 'https://örnek.com', 'data:text/html,x', '']) {
      expect(isValidUrl(bad)).toBe(false)
    }
  })
})

describe('validateProvider', () => {
  it('passes a minimal kurum (name and one way to reach it)', () => {
    expect(validateProvider(valid())).toEqual({})
  })

  it('needs a name', () => {
    const f = valid()
    f.name = '   '
    expect(validateProvider(f).name).toBe(t.validation.required)
  })

  it('needs a phone or an email, and says so on both fields', () => {
    const f = valid()
    f.email = ''
    const e = validateProvider(f)
    expect(e.phone).toBe(t.validation.contactRequired)
    expect(e.email).toBe(t.validation.contactRequired)
    f.phone = '0532 123 45 67'
    expect(validateProvider(f)).toEqual({})
  })

  it('checks email shape, website and social links', () => {
    const f = valid()
    f.email = 'not-an-email'
    f.website = 'ornek.com'
    f.social.instagram = 'javascript:alert(1)'
    const e = validateProvider(f)
    expect(e.email).toBe(t.validation.emailInvalid)
    expect(e.website).toBe(t.validation.urlInvalid)
    expect(e['social.instagram']).toBe(t.validation.urlInvalid)
  })

  it('checks ages and the athlete count', () => {
    const f = valid()
    f.ageMin = '12'
    f.ageMax = '8'
    expect(validateProvider(f).ageMax).toBe(t.validation.ageRange)
    f.ageMax = '200'
    expect(validateProvider(f).ageMax).toBe(t.validation.wholeNumber(0, 120))
    f.ageMax = '15'
    f.activeAthleteCount = '-3'
    expect(validateProvider(f).activeAthleteCount).toBeTruthy()
  })

  it('disability work: "yes" needs an approach, a type and, for Other, a text', () => {
    const f = valid()
    f.worksWithDisabilities = 'yes'
    let e = validateProvider(f)
    expect(e.disabilityApproach).toBe(t.validation.disabilityApproachRequired)
    expect(e.disabilityTypes).toBe(t.validation.disabilityTypesRequired)
    f.disabilityApproach = 'BOTH'
    f.disabilityTypes = ['OTHER']
    e = validateProvider(f)
    expect(e.disabilityOtherText).toBe(t.validation.disabilityOtherRequired)
    f.disabilityOtherText = 'Nadir hastalık'
    expect(validateProvider(f)).toEqual({})
  })

  it('key people: a name each, valid emails, at most 20', () => {
    const f = valid()
    f.keyPeople = [emptyKeyPerson()]
    f.keyPeople[0]!.email = 'x'
    const e = validateProvider(f)
    expect(e['keyPeople.0.name']).toBe(t.validation.required)
    expect(e['keyPeople.0.email']).toBe(t.validation.emailInvalid)
    f.keyPeople = Array.from({ length: 21 }, () => ({ ...emptyKeyPerson(), name: 'A' }))
    expect(validateProvider(f).keyPeople).toBe(t.validation.keyPeopleMax(20))
  })

  it('ignores key people of a type that cannot have them', () => {
    const f = valid()
    f.providerType = 'INDIVIDUAL'
    f.keyPeople = [emptyKeyPerson()]
    expect(validateProvider(f)).toEqual({})
  })

  it('the create page only checks name and contact', () => {
    const f = emptyProviderForm('SCHOOL')
    f.ageMin = '999'
    expect(Object.keys(validateNewProvider(f)).sort()).toEqual(['email', 'name', 'phone'])
  })
})

describe('formToRequest', () => {
  it('trims, lower-cases the email and turns empty text into null', () => {
    const f = valid()
    f.name = '  Demo  '
    f.email = ' INFO@Ornek.com '
    f.description = '   '
    const r = formToRequest(f, { version: 7, role: 'OWNER' })
    expect(r.name).toBe('Demo')
    expect(r.email).toBe('info@ornek.com')
    expect(r.description).toBeNull()
    expect(r.version).toBe(7)
  })

  it('leaves the version out on create', () => {
    expect(formToRequest(valid(), { role: 'OWNER' }).version).toBeUndefined()
  })

  it('only owners send monthlySummaryEmail; staff leave it out so it keeps its value', () => {
    const f = valid()
    f.monthlySummaryEmail = false
    expect(formToRequest(f, { role: 'OWNER' }).monthlySummaryEmail).toBe(false)
    expect('monthlySummaryEmail' in formToRequest(f, { role: 'STAFF' })).toBe(false)
    expect('monthlySummaryEmail' in formToRequest(f, { role: null })).toBe(false)
  })

  it('sends no disability details unless the answer is "yes" (the API refuses them otherwise)', () => {
    const f = valid()
    f.worksWithDisabilities = 'no'
    f.disabilityApproach = 'BOTH'
    f.disabilityTypes = ['VISUAL']
    const r = formToRequest(f, { role: 'OWNER' })
    expect(r.worksWithDisabilities).toBe(false)
    expect(r.disabilityApproach).toBeNull()
    expect(r.disabilityTypes).toEqual([])
  })

  it('sends the Other text only when Other is chosen', () => {
    const f = valid()
    f.worksWithDisabilities = 'yes'
    f.disabilityApproach = 'INCLUSIVE'
    f.disabilityTypes = ['VISUAL']
    f.disabilityOtherText = 'left over'
    expect(formToRequest(f, { role: 'OWNER' }).disabilityOtherText).toBeNull()
  })

  it('sends no key people for a type that cannot have them', () => {
    const f = valid()
    f.keyPeople = [{ ...emptyKeyPerson(), name: 'Ayşe' }]
    expect(formToRequest(f, { role: 'OWNER' }).keyPeople).toHaveLength(1)
    f.providerType = 'MUNICIPALITY'
    expect(formToRequest(f, { role: 'OWNER' }).keyPeople).toEqual([])
    expect(allowsKeyPeople('MUNICIPALITY')).toBe(false)
  })

  it('keeps only the filled social links', () => {
    const f = valid()
    f.social.instagram = ' https://instagram.com/demo '
    expect(formToRequest(f, { role: 'OWNER' }).socialLinks).toEqual({ instagram: 'https://instagram.com/demo' })
  })
})

describe('providerToForm', () => {
  it('round-trips every field of an answer (an update is a full replace, nothing may get lost)', () => {
    const p: Provider = {
      id: 'p1', version: 2, active: true, monthlySummaryEmail: false, providerType: 'SCHOOL', name: 'Demo Okul',
      description: 'Hakkında', phone: '+905321234567', email: 'a@b.co', website: 'https://ornek.com',
      socialLinks: { instagram: 'https://instagram.com/demo' }, workingHours: null, workingHoursText: 'Hafta içi', ageMin: 6, ageMax: 16,
      activitiesText: 'Yüzme', activeAthleteCount: 120, worksWithDisabilities: true, disabilityApproach: 'BOTH',
      disabilityTypes: ['VISUAL', 'OTHER'], disabilityOtherText: 'X', staffExperienceText: 'Deneyim', disabilityNotes: 'Not',
      keyPeople: [{ id: 'k1', name: 'Ayşe', title: 'Müdür', phone: '0532', email: 'k@b.co' }],
      planCode: 'DEFAULT', logo: null, cover: null, myRole: 'OWNER', completeness: { complete: true, missing: [] },
      createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z',
    }
    const r = formToRequest(providerToForm(p), { version: p.version, role: 'OWNER' })
    expect(r).toMatchObject({
      version: 2, providerType: 'SCHOOL', name: 'Demo Okul', description: 'Hakkında', phone: '+905321234567', email: 'a@b.co',
      website: 'https://ornek.com', socialLinks: { instagram: 'https://instagram.com/demo' }, workingHoursText: 'Hafta içi',
      ageMin: 6, ageMax: 16, activitiesText: 'Yüzme', activeAthleteCount: 120, worksWithDisabilities: true,
      disabilityApproach: 'BOTH', disabilityTypes: ['VISUAL', 'OTHER'], disabilityOtherText: 'X', staffExperienceText: 'Deneyim',
      disabilityNotes: 'Not', keyPeople: [{ name: 'Ayşe', title: 'Müdür', phone: '0532', email: 'k@b.co' }], monthlySummaryEmail: false,
    })
  })
})

describe('working hours in the kurum form', () => {
  const days = (open: boolean[]) =>
    ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'].map((day, i) => ({
      day: day as WeekdayName,
      open: open[i]!,
      opensAt: open[i] ? '08:00' : null,
      closesAt: open[i] ? '17:00' : null,
    }))
  const weekdays = { days: days([true, true, true, true, true, false, false]), publicHolidaysClosed: true }

  it('leaves workingHours out of the request while the kurum has none and added none (the API then keeps the stored hours)', () => {
    const r = formToRequest(valid(), { version: 3, role: 'OWNER' })
    expect('workingHours' in r).toBe(false)
    expect(JSON.stringify(r)).not.toContain('workingHours"')
  })

  it('sends all seven days and the holiday flag once hours are added or loaded', () => {
    const f = valid()
    startHours(f.hours)
    const r = formToRequest(f, { version: 3, role: 'OWNER' })
    expect(r.workingHours?.days).toHaveLength(7)
    expect(r.workingHours?.days[0]).toEqual({ day: 'MONDAY', open: true, opensAt: '09:00', closesAt: '18:00' })
    expect(r.workingHours?.days[5]).toEqual({ day: 'SATURDAY', open: false, opensAt: null, closesAt: null })
    expect(r.workingHours?.publicHolidaysClosed).toBe(true)
  })

  it('keeps stored hours when the form is saved unchanged, and the note separately', () => {
    const p = { workingHours: weekdays, workingHoursText: 'Arife günleri 13:00’e kadar' } as Provider
    const f = providerToForm({ ...({} as Provider), ...p, name: 'X', providerType: 'CLUB', monthlySummaryEmail: true })
    const r = formToRequest(f, { role: 'OWNER' })
    expect(r.workingHours).toEqual(weekdays)
    expect(r.workingHoursText).toBe('Arife günleri 13:00’e kadar')
  })

  it('stops the save with a field error when a time is wrong, and only then', () => {
    const f = valid()
    expect(validateProvider(f)).toEqual({})
    startHours(f.hours)
    expect(validateProvider(f)).toEqual({})
    f.hours.range.closesAt = '08:00'
    expect(validateProvider(f)['hours.range']).toBe(t.provider.hours.v.order)
  })
})

describe('fieldForProviderErrorCode', () => {
  it('puts the API refusals next to their fields', () => {
    expect(fieldForProviderErrorCode('CONTACT_REQUIRED')).toBe('phone')
    expect(fieldForProviderErrorCode('INVALID_PHONE')).toBe('phone')
    expect(fieldForProviderErrorCode('INVALID_URL')).toBe('website')
    expect(fieldForProviderErrorCode('INVALID_AGE_RANGE')).toBe('ageMax')
    expect(fieldForProviderErrorCode('WORKING_HOURS_INVALID')).toBe('hours')
    expect(fieldForProviderErrorCode('STALE_VERSION')).toBeNull()
  })
})
