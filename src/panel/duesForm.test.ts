import { beforeAll, describe, expect, it } from 'vitest'
import { setLang } from '@/i18n'
import { checkPaidOn, checkReason, decideAmount, formatAmountInput, noteToSend, parseAmount, rowPrefill, sameAmount, skipReason } from './duesForm'

beforeAll(() => setLang('tr'))

const ok = (v: number) => ({ ok: true, value: v })

describe('reading an amount', () => {
  it('takes a decimal comma or a decimal point', () => {
    expect(parseAmount('1250,50')).toEqual(ok(1250.5))
    expect(parseAmount('1250.50')).toEqual(ok(1250.5))
    expect(parseAmount('1800')).toEqual(ok(1800))
    expect(parseAmount('80,5')).toEqual(ok(80.5))
  })

  it('takes thousands marks in either style', () => {
    expect(parseAmount('1.250,50')).toEqual(ok(1250.5))
    expect(parseAmount('1,250.50')).toEqual(ok(1250.5))
    expect(parseAmount('1.800')).toEqual(ok(1800))
  })

  it('ignores spaces and a TL mark', () => {
    expect(parseAmount(' 1 800 TL ')).toEqual(ok(1800))
    expect(parseAmount('1.250,50 TL')).toEqual(ok(1250.5))
  })

  it('refuses text, too many decimals and misplaced marks', () => {
    for (const bad of ['abc', '12,345,67', '1,2,3', '1.25.0', '12,', '12,5055', '0.125', '--5']) {
      expect(parseAmount(bad).ok, bad).toBe(false)
    }
    expect(parseAmount('')).toEqual({ ok: false, reason: 'empty' })
    expect(parseAmount('12,5055')).toEqual({ ok: false, reason: 'invalid' })
  })

  it('wants more than 0 and at most 1 000 000', () => {
    expect(parseAmount('0')).toEqual({ ok: false, reason: 'range' })
    expect(parseAmount('1000000')).toEqual(ok(1_000_000))
    expect(parseAmount('1000000,01')).toEqual({ ok: false, reason: 'range' })
    expect(parseAmount('1.250.000')).toEqual({ ok: false, reason: 'range' })
  })

  it('writes an amount for an input', () => {
    expect(formatAmountInput(1800)).toBe('1800')
    expect(formatAmountInput(1250.5)).toBe('1250,5')
    expect(formatAmountInput(1250.55)).toBe('1250,55')
    setLang('en')
    expect(formatAmountInput(1250.5)).toBe('1250.5')
    setLang('tr')
  })
})

describe('the pre-fill and the different amount', () => {
  it('prefers the API pre-fill, then the personal amount, then the regular price', () => {
    expect(rowPrefill({ prefillAmount: 900, personalAmount: 900 }, 1200)).toBe(900)
    expect(rowPrefill({ prefillAmount: null, personalAmount: 800 }, 1200)).toBe(800)
    expect(rowPrefill({ prefillAmount: null, personalAmount: null }, 1200)).toBe(1200)
    expect(rowPrefill({ prefillAmount: null, personalAmount: null }, null)).toBeNull()
  })

  it('compares to the cent', () => {
    expect(sameAmount(80, 80.0)).toBe(true)
    expect(sameAmount(80.1, 80.10000000000001)).toBe(true)
    expect(sameAmount(80, 80.01)).toBe(false)
  })

  it('sends no amount while the field is closed, so the API pre-fills', () => {
    expect(decideAmount(false, 'ignored', 1800)).toEqual({ different: false })
  })

  it('sends the typed amount and says whether it differs', () => {
    expect(decideAmount(true, '1800', 1800)).toEqual({ amount: 1800, different: false })
    expect(decideAmount(true, '1.250,50', 1800)).toEqual({ amount: 1250.5, different: true })
    expect(decideAmount(true, '10', null)).toEqual({ amount: 10, different: true })
  })

  it('reports a bad amount instead of sending it', () => {
    expect(decideAmount(true, 'abc', 1800)).toEqual({ different: false, error: 'invalid' })
    expect(decideAmount(true, '', 1800)).toEqual({ different: false, error: 'empty' })
    expect(decideAmount(true, '0', 1800)).toEqual({ different: false, error: 'range' })
  })
})

describe('the paid-on date, the note and the reason', () => {
  it('wants a real day, not before 2000 and not after today', () => {
    expect(checkPaidOn('', '2026-12-08')).toBe('required')
    expect(checkPaidOn('2026-12-08', '2026-12-08')).toBeNull()
    expect(checkPaidOn('2026-12-09', '2026-12-08')).toBe('future')
    expect(checkPaidOn('1999-12-31', '2026-12-08')).toBe('past')
    expect(checkPaidOn('2026-02-30', '2026-12-08')).toBe('invalid')
    expect(checkPaidOn('08.12.2026', '2026-12-08')).toBe('invalid')
  })

  it('leaves a blank note out', () => {
    expect(noteToSend('  ')).toBeUndefined()
    expect(noteToSend(' elden ')).toBe('elden')
  })

  it('wants a reason of 1 to 500 characters', () => {
    expect(checkReason('  ')).toBe('required')
    expect(checkReason('yanlış öğrenci')).toBeNull()
    expect(checkReason('a'.repeat(501))).toBe('tooLong')
  })

  it('names the reason of a skipped student', () => {
    expect(skipReason('ALREADY_RECORDED')).toBe('ALREADY_RECORDED')
    expect(skipReason('something new')).toBe('OTHER')
  })
})
