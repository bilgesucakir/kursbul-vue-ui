import { describe, expect, it } from 'vitest'
import type { ProviderLocation } from '@/api/types'
import { setLang, t } from '@/i18n'
import {
  ACCESSIBILITY_FEATURES,
  emptyLocationForm,
  fieldForErrorCode,
  formToLocationRequest,
  hasPin,
  locationToForm,
  nudge,
  placeLine,
  validateLocation,
} from './locationForm'

setLang('tr')

function valid() {
  const f = emptyLocationForm()
  f.districtId = 1
  f.neighborhoodId = 2
  for (const k of ACCESSIBILITY_FEATURES) f.accessibility[k] = 'no'
  return f
}

describe('validateLocation', () => {
  it('passes a minimal location (district, mahalle, every accessibility question answered)', () => {
    expect(validateLocation(valid())).toEqual({})
  })

  it('needs district and mahalle', () => {
    const e = validateLocation(emptyLocationForm())
    expect(e.districtId).toBe(t.validation.districtRequired)
    expect(e.neighborhoodId).toBe(t.validation.neighborhoodRequired)
  })

  it('needs every accessibility question answered', () => {
    const f = valid()
    f.accessibility.ACCESSIBLE_TOILET = ''
    expect(validateLocation(f).accessibility).toBe(t.validation.accessibilityIncomplete)
  })

  it('"show the exact address" needs an address and a pin', () => {
    const f = valid()
    f.showExactAddress = true
    let e = validateLocation(f)
    expect(e.addressLine).toBe(t.validation.addressRequiredForExact)
    expect(e.showExactAddress).toBe(t.validation.pinRequiredForExact)
    f.addressLine = '5 Test Sokak'
    f.latitude = 40.99
    f.longitude = 29.03
    e = validateLocation(f)
    expect(e).toEqual({})
  })
})

describe('formToLocationRequest', () => {
  it('sends the pin only when there is one, and never "exact address" without it', () => {
    const f = valid()
    f.showExactAddress = true
    const r = formToLocationRequest(f)
    expect(r.latitude).toBeNull()
    expect(r.longitude).toBeNull()
    expect(r.showExactAddress).toBe(false)
  })

  it('maps the answers to booleans and trims text', () => {
    const f = valid()
    f.accessibility.STEP_FREE_ACCESS = 'yes'
    f.label = '  Kadıköy salonu '
    f.latitude = 40.9912
    f.longitude = 29.0312
    f.primary = true
    const r = formToLocationRequest(f, 5)
    expect(r.accessibility.STEP_FREE_ACCESS).toBe(true)
    expect(r.accessibility.ACCESSIBLE_PARKING).toBe(false)
    expect(r.label).toBe('Kadıköy salonu')
    expect(r).toMatchObject({ districtId: 1, neighborhoodId: 2, latitude: 40.9912, longitude: 29.0312, primary: true, version: 5 })
  })

  it('leaves the version out on create', () => {
    expect(formToLocationRequest(valid()).version).toBeUndefined()
  })
})

describe('locationToForm', () => {
  const base: ProviderLocation = {
    id: 'l1', version: 1, label: 'Salon', addressLine: '5 Test Sokak', showExactAddress: true, districtId: 1, districtName: 'Kadıköy',
    cityId: 34, cityName: 'İstanbul', neighborhoodId: 2, neighborhoodName: 'Caferağa', latitude: 40.99, longitude: 29.03,
    hasCoordinates: true, primary: true, accessibility: { STEP_FREE_ACCESS: true, ACCESSIBLE_TOILET: false },
    otherAccessibilityText: null, transitStops: [], photos: [], createdAt: '', updatedAt: '',
  }

  it('reads the saved answers back (missing ones stay unanswered)', () => {
    const f = locationToForm(base)
    expect(f.accessibility.STEP_FREE_ACCESS).toBe('yes')
    expect(f.accessibility.ACCESSIBLE_TOILET).toBe('no')
    expect(f.accessibility.LIFT_OR_SINGLE_FLOOR).toBe('')
    expect(hasPin(f)).toBe(true)
  })

  it('a location without a real pin starts without one (the API holds the district centre then)', () => {
    const f = locationToForm({ ...base, hasCoordinates: false })
    expect(hasPin(f)).toBe(false)
  })

  it('summarises the place for the list row', () => {
    expect(placeLine(base)).toBe('Caferağa, Kadıköy')
  })
})

describe('fieldForErrorCode', () => {
  it('links the pin and address refusals to their fields', () => {
    expect(fieldForErrorCode('COORDINATES_REQUIRED')).toBe('showExactAddress')
    expect(fieldForErrorCode('ADDRESS_REQUIRED')).toBe('addressLine')
    expect(fieldForErrorCode('COORDINATES_OUTSIDE_DISTRICT')).toBe('pin')
    expect(fieldForErrorCode('LOCATION_IN_USE')).toBeNull()
  })
})

describe('nudge', () => {
  it('moves the pin a little and keeps it inside the box the API accepts', () => {
    expect(nudge({ lat: 41, lng: 29 }, 0.0002, 0)).toEqual({ lat: 41.0002, lng: 29 })
    expect(nudge({ lat: 42.4999, lng: 29 }, 1, 0).lat).toBe(42.5)
    expect(nudge({ lat: 41, lng: 25.6 }, 0, -1).lng).toBe(25.5)
  })
})
