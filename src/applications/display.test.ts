import { describe, expect, it } from 'vitest'
import { ApiError } from '@/api/client'
import { setLang, t } from '@/i18n'
import { applicationErrorMessage, fullName, statusLabel, tryoutWhen, waitText } from './display'

setLang('tr')

describe('showing an application in words', () => {
  it('names the status with the same words StatusText uses', () => {
    expect(statusLabel('TRYOUT_PENDING')).toBe('Seçme bekleniyor')
    expect(statusLabel('REJECTED')).toBe('Kabul edilmedi')
    expect(statusLabel('COURSE_DELETED')).toBe(t.status.courseGone)
  })

  it('shows the tryout on the Turkish clock, not the browser clock', () => {
    // 14:00 UTC is 17:00 in Istanbul (UTC+3 all year)
    expect(tryoutWhen('2026-12-12T14:00:00Z')).toBe('12 Aralık 2026, 17:00 (Türkiye saati)')
    // 22:30 UTC is already the next Turkish day
    expect(tryoutWhen('2026-12-12T22:30:00Z')).toContain('13 Aralık 2026, 01:30')
    expect(tryoutWhen('nonsense')).toBe('')
  })

  it('joins first and last name', () => {
    expect(fullName({ firstName: 'Elif', lastName: 'Demir' })).toBe('Elif Demir')
  })

  it('says a wait in seconds, minutes or hours', () => {
    expect(waitText(null)).toBe('biraz')
    expect(waitText(30)).toBe('30 saniye')
    expect(waitText(600)).toBe('10 dakika')
    expect(waitText(5 * 3600 + 1)).toBe('6 saat')
  })

  it('maps the daily limit with its wait, and uses applicant words for shared codes', () => {
    expect(applicationErrorMessage(new ApiError(429, 'APPLICATION_LIMIT_REACHED', 'server text', 7200))).toContain('2 saat')
    expect(applicationErrorMessage(new ApiError(400, 'AGE_OUT_OF_RANGE', 'server text'))).toBe(t.apply.codes.AGE_OUT_OF_RANGE)
    expect(applicationErrorMessage(new ApiError(400, 'AGE_OUT_OF_RANGE', 'server text'))).not.toContain('Öğrenci')
    expect(applicationErrorMessage(new ApiError(409, 'DUPLICATE_APPLICATION', 'server text'))).toBe(t.errors.byCode.DUPLICATE_APPLICATION)
    expect(applicationErrorMessage(new ApiError(500, 'WHATEVER', 'server text'))).toBe(t.errors.generic)
  })
})
