/**
 * The location form (doc 15, doc 02 "Venue form flow"): state <-> API request and the checks.
 * Coordinates are never typed: they come from the suggested pin the person drags (or from clicking the map).
 */
import type { AccessibilityFeature, LocationRequest, ProviderLocation, TransitMode, Wheelchair } from '@/api/types'
import { t } from '@/i18n'

export const ACCESSIBILITY_FEATURES: AccessibilityFeature[] = [
  'STEP_FREE_ACCESS',
  'LIFT_OR_SINGLE_FLOOR',
  'ACCESSIBLE_TOILET',
  'ACCESSIBLE_CHANGING_ROOM',
  'ACCESSIBLE_PARKING',
]

export const TRANSIT_MODES: TransitMode[] = ['METRO', 'TRAM', 'BUS', 'TRAIN', 'FERRY', 'OTHER']
export const WHEELCHAIR_VALUES: Wheelchair[] = ['YES', 'NO', 'UNKNOWN']

export const LOCATION_LIMITS = { label: 100, address: 300, otherAccessibility: 500 } as const

/** Each question is yes, no, or not answered yet; "not answered" cannot be saved (400 ACCESSIBILITY_INCOMPLETE). */
export type Answer = '' | 'yes' | 'no'

export interface LocationForm {
  label: string
  addressLine: string
  cityId: number | null
  districtId: number | null
  neighborhoodId: number | null
  latitude: number | null
  longitude: number | null
  showExactAddress: boolean
  primary: boolean
  accessibility: Record<AccessibilityFeature, Answer>
  otherAccessibilityText: string
}

export function emptyLocationForm(): LocationForm {
  return {
    label: '',
    addressLine: '',
    cityId: null,
    districtId: null,
    neighborhoodId: null,
    latitude: null,
    longitude: null,
    showExactAddress: false,
    primary: false,
    accessibility: {
      STEP_FREE_ACCESS: '',
      LIFT_OR_SINGLE_FLOOR: '',
      ACCESSIBLE_TOILET: '',
      ACCESSIBLE_CHANGING_ROOM: '',
      ACCESSIBLE_PARKING: '',
    },
    otherAccessibilityText: '',
  }
}

export function locationToForm(l: ProviderLocation): LocationForm {
  const f = emptyLocationForm()
  f.label = l.label ?? ''
  f.addressLine = l.addressLine ?? ''
  f.cityId = l.cityId
  f.districtId = l.districtId
  f.neighborhoodId = l.neighborhoodId
  // Without a real pin the API holds the district centre: that is not a pin, so the form starts without one.
  f.latitude = l.hasCoordinates ? l.latitude : null
  f.longitude = l.hasCoordinates ? l.longitude : null
  f.showExactAddress = l.showExactAddress
  f.primary = l.primary
  for (const k of ACCESSIBILITY_FEATURES) {
    const v = l.accessibility?.[k]
    f.accessibility[k] = v === true ? 'yes' : v === false ? 'no' : ''
  }
  f.otherAccessibilityText = l.otherAccessibilityText ?? ''
  return f
}

export function hasPin(f: Pick<LocationForm, 'latitude' | 'longitude'>): boolean {
  return f.latitude !== null && f.longitude !== null
}

export type LocationErrors = Partial<Record<string, string>>

export function validateLocation(f: LocationForm): LocationErrors {
  const e: LocationErrors = {}
  if (f.label.trim().length > LOCATION_LIMITS.label) e.label = t.validation.maxLength(LOCATION_LIMITS.label)
  if (f.addressLine.trim().length > LOCATION_LIMITS.address) e.addressLine = t.validation.maxLength(LOCATION_LIMITS.address)
  if (f.districtId === null) e.districtId = t.validation.districtRequired
  if (f.neighborhoodId === null) e.neighborhoodId = t.validation.neighborhoodRequired
  if (f.showExactAddress) {
    if (!f.addressLine.trim()) e.addressLine = t.validation.addressRequiredForExact
    if (!hasPin(f)) e.showExactAddress = t.validation.pinRequiredForExact
  }
  if (ACCESSIBILITY_FEATURES.some((k) => f.accessibility[k] === '')) e.accessibility = t.validation.accessibilityIncomplete
  if (f.otherAccessibilityText.trim().length > LOCATION_LIMITS.otherAccessibility) {
    e.otherAccessibilityText = t.validation.maxLength(LOCATION_LIMITS.otherAccessibility)
  }
  return e
}

/** Only call after validateLocation() returned no errors. `version` is sent on update. */
export function formToLocationRequest(f: LocationForm, version?: number): LocationRequest {
  const pin = hasPin(f)
  const accessibility = {} as Record<AccessibilityFeature, boolean>
  for (const k of ACCESSIBILITY_FEATURES) accessibility[k] = f.accessibility[k] === 'yes'
  const req: LocationRequest = {
    label: f.label.trim() || null,
    addressLine: f.addressLine.trim() || null,
    districtId: f.districtId as number,
    neighborhoodId: f.neighborhoodId as number,
    latitude: pin ? f.latitude : null,
    longitude: pin ? f.longitude : null,
    // Without a pin the API would refuse "show the exact address"; the form already blocks it, this is the second guard.
    showExactAddress: f.showExactAddress && pin,
    primary: f.primary,
    accessibility,
    otherAccessibilityText: f.otherAccessibilityText.trim() || null,
  }
  if (version !== undefined) req.version = version
  return req
}

/** "5 Test Sokak" style summary for the list row: "Caferağa, Kadıköy". */
export function placeLine(l: Pick<ProviderLocation, 'neighborhoodName' | 'districtName'>): string {
  return [l.neighborhoodName, l.districtName].filter(Boolean).join(', ')
}

/** A reasonable first map centre for a district without a pin: its centroid, else the middle of Turkey. */
export const TURKEY_CENTER = { lat: 39.0, lng: 35.0 }
export function nudge(pin: { lat: number; lng: number }, dLat: number, dLng: number): { lat: number; lng: number } {
  const round = (n: number) => Math.round(n * 1e6) / 1e6
  return { lat: round(Math.min(42.5, Math.max(35.5, pin.lat + dLat))), lng: round(Math.min(45, Math.max(25.5, pin.lng + dLng))) }
}

/** Which form field an API error code belongs to, so the message sits next to the field (and is linked to it). */
export function fieldForErrorCode(code: string): string | null {
  switch (code) {
    case 'COORDINATES_REQUIRED':
      return 'showExactAddress'
    case 'ADDRESS_REQUIRED':
      return 'addressLine'
    case 'ACCESSIBILITY_INCOMPLETE':
      return 'accessibility'
    case 'UNKNOWN_DISTRICT':
      return 'districtId'
    case 'UNKNOWN_NEIGHBORHOOD':
      return 'neighborhoodId'
    case 'COORDINATES_OUTSIDE_DISTRICT':
    case 'LOCATION_OUTSIDE_TURKEY':
    case 'COORDINATES_INCOMPLETE':
      return 'pin'
    default:
      return null
  }
}
