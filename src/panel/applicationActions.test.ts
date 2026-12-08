import { describe, expect, it } from 'vitest'
import { setLang, t } from '@/i18n'
import { emptyTryoutForm, REJECTION_REASONS, toRejectRequest, toRemoveRequest, toTryoutRequest, validateTryout } from './applicationActions'

setLang('tr')

// 2026-12-08 12:00 UTC = 15:00 in Istanbul
const NOW = new Date('2026-12-08T12:00:00Z')
const form = (over: Record<string, string> = {}) => ({ ...emptyTryoutForm(), date: '2026-12-10', time: '17:00', place: 'Spor salonu', ...over })

describe('the tryout invitation form', () => {
  it('asks for date, time and place', () => {
    const e = validateTryout(emptyTryoutForm(), NOW)
    expect(e.date).toBe(t.panelApps.tryoutErrors.date)
    expect(e.time).toBe(t.panelApps.tryoutErrors.time)
    expect(e.place).toBe(t.panelApps.tryoutErrors.place)
    expect(validateTryout(form(), NOW)).toEqual({})
  })

  it('must be in the future on the Turkish clock', () => {
    // 14:59 Turkish time today is before now (15:00), 15:01 is after
    expect(validateTryout(form({ date: '2026-12-08', time: '14:59' }), NOW).date).toBe(t.panelApps.tryoutErrors.past)
    expect(validateTryout(form({ date: '2026-12-08', time: '15:01' }), NOW)).toEqual({})
    expect(validateTryout(form({ date: '2026-12-07', time: '23:00' }), NOW).date).toBe(t.panelApps.tryoutErrors.past)
  })

  it('refuses a day that does not exist and too long texts', () => {
    expect(validateTryout(form({ date: '2026-02-31' }), NOW).date).toBeTruthy()
    expect(validateTryout(form({ place: 'x'.repeat(201) }), NOW).place).toBeTruthy()
    expect(validateTryout(form({ notes: 'x'.repeat(501) }), NOW).notes).toBeTruthy()
  })

  it('sends the Turkish time as a UTC instant (17:00 in Istanbul is 14:00 UTC) with the version, and leaves an empty note out', () => {
    expect(toTryoutRequest(form(), 4)).toEqual({ version: 4, tryoutAt: '2026-12-10T14:00:00Z', tryoutPlace: 'Spor salonu' })
    expect(toTryoutRequest(form({ notes: ' Spor ayakkabısı getirin ', place: ' Salon ' }), 4)).toEqual({
      version: 4,
      tryoutAt: '2026-12-10T14:00:00Z',
      tryoutPlace: 'Salon',
      tryoutNotes: 'Spor ayakkabısı getirin',
    })
  })

  it('a time just after midnight in Istanbul is the day before in UTC', () => {
    expect(toTryoutRequest(form({ time: '01:30' }), 1).tryoutAt).toBe('2026-12-09T22:30:00Z')
  })
})

describe('the decision forms', () => {
  it('has the reasons of doc 19', () => {
    expect(REJECTION_REASONS).toEqual(['DID_NOT_ATTEND_TRYOUT', 'AGE_NOT_SUITABLE', 'TRYOUT_RESULT', 'COURSE_FULL', 'OTHER'])
    for (const r of REJECTION_REASONS) expect(t.appView.reasons[r], r).toBeTruthy()
  })
  it('sends the version and only the reason and note that were given', () => {
    expect(toRejectRequest({ reason: '', note: '' }, 2)).toEqual({ version: 2 })
    expect(toRejectRequest({ reason: 'COURSE_FULL', note: ' Yer kalmadı ' }, 2)).toEqual({ version: 2, reason: 'COURSE_FULL', note: 'Yer kalmadı' })
    expect(toRemoveRequest('', 3)).toEqual({ version: 3 })
    expect(toRemoveRequest('Devamsızlık', 3)).toEqual({ version: 3, note: 'Devamsızlık' })
  })
})
