import { describe, expect, it } from 'vitest'
import { ApiError } from '@/api/client'
import { en } from './en'
import { tr } from './tr'
import { errorMessage, setLang, t } from './index'

/** Every code the Kurum pages can get (API docs 15, 25, 27). */
const CODES = [
  'OWNER_ONLY', 'STALE_VERSION', 'VERSION_REQUIRED', 'CONTACT_REQUIRED', 'INVALID_PHONE', 'INVALID_URL', 'UNKNOWN_SOCIAL_LINK_KEY',
  'INVALID_AGE_RANGE', 'DISABILITY_APPROACH_REQUIRED', 'DISABILITY_TYPES_REQUIRED', 'DISABILITY_OTHER_TEXT_REQUIRED',
  'DISABILITY_INFO_INCONSISTENT', 'KEY_PEOPLE_NOT_ALLOWED', 'UNKNOWN_DISTRICT', 'UNKNOWN_NEIGHBORHOOD', 'LOCATION_OUTSIDE_TURKEY',
  'COORDINATES_INCOMPLETE', 'COORDINATES_REQUIRED', 'COORDINATES_OUTSIDE_DISTRICT', 'ADDRESS_REQUIRED', 'ACCESSIBILITY_INCOMPLETE',
  'INVALID_TRANSIT_SOURCE', 'LOCATION_LIMIT_REACHED', 'TRANSIT_STOP_LIMIT_REACHED', 'LOCATION_IN_USE', 'LOCATION_NOT_FOUND',
  'TRANSIT_STOP_NOT_FOUND', 'PROVIDER_NOT_FOUND', 'NO_PROVIDER', 'MEMBER_NOT_FOUND', 'INVITATION_NOT_FOUND', 'LAST_OWNER',
  'TOO_MANY_INVITATIONS', 'PLAN_LIMIT_REACHED', 'ALREADY_PROVIDER_MEMBER', 'INVALID_INVITATION', 'INVITATION_EMAIL_MISMATCH',
  'REAUTHENTICATION_REQUIRED', 'REAUTHENTICATION_FAILED', 'INVALID_OR_EXPIRED_CODE', 'PASSWORD_REAUTH_REQUIRED', 'CODE_COOLDOWN',
  'GEOCODER_UNAVAILABLE', 'GEOCODER_BUSY', 'TRANSIT_LOOKUP_UNAVAILABLE', 'TRANSIT_LOOKUP_BUSY', 'FILE_REQUIRED', 'INVALID_IMAGE',
  'IMAGE_TOO_LARGE', 'FILE_TOO_LARGE', 'UNSUPPORTED_IMAGE_TYPE', 'IMAGE_NOT_FOUND', 'IMAGE_STORAGE_FAILED', 'IMAGES_NOT_CONFIGURED',
  'IMAGE_PROCESSING_BUSY',
]

describe('error codes of the Kurum pages', () => {
  it('each has our own text in Turkish and English', () => {
    for (const c of CODES) {
      expect(tr.errors.byCode[c], c).toBeTruthy()
      expect(en.errors.byCode[c], c).toBeTruthy()
    }
  })

  it('errorMessage shows our text for the code, never the server message', () => {
    setLang('tr')
    for (const code of ['LAST_OWNER', 'LOCATION_IN_USE', 'OWNER_ONLY', 'STALE_VERSION', 'COORDINATES_REQUIRED']) {
      expect(errorMessage(new ApiError(409, code, 'server text <b>x</b>'))).toBe(t.errors.byCode[code])
    }
    expect(errorMessage(new ApiError(409, 'LAST_OWNER', 'server text'))).not.toContain('server text')
  })

  it('an unknown code falls back to the generic text', () => {
    setLang('tr')
    expect(errorMessage(new ApiError(500, 'SOMETHING_NEW', 'x'))).toBe(t.errors.generic)
  })
})
