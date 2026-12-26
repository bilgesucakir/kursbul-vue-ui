import { describe, expect, it } from 'vitest'
import { setLang, t } from '@/i18n'
import { checkBirthDate, checkEmail, checkName, checkNewPassword, normalizeName } from './validation'

setLang('tr')
const TODAY = new Date(2026, 11, 6)

describe('names', () => {
  it('accepts Turkish and other letters, spaces, apostrophes, hyphens, dots', () => {
    for (const n of ['Ayşe', 'Çağrı Öztürk', "O'Brien", 'Jean-Luc', 'Mehmet A.', 'İpek']) expect(checkName(n)).toBeNull()
  })
  it('refuses empty, digits, a leading symbol and over 100 characters', () => {
    expect(checkName('   ')).toBe(t.validation.nameRequired)
    expect(checkName('Ali2')).toBe(t.validation.nameInvalid)
    expect(checkName('-Ali')).toBe(t.validation.nameInvalid)
    expect(checkName('a'.repeat(101))).toBe(t.validation.nameTooLong)
  })
  it('collapses spaces like the API', () => {
    expect(normalizeName('  Ayşe   Nur ')).toBe('Ayşe Nur')
  })
})

describe('email', () => {
  it('accepts a normal address, refuses broken ones', () => {
    expect(checkEmail(' veli@example.com ')).toBeNull()
    expect(checkEmail('')).toBe(t.validation.emailRequired)
    for (const e of ['veli@', 'veli@example', 'a b@example.com', 'a@@example.com']) expect(checkEmail(e)).toBe(t.validation.emailInvalid)
  })
})

describe('new password', () => {
  it('needs 10 to 128 characters with a letter and a digit', () => {
    expect(checkNewPassword('kursbul2026')).toBeNull()
    expect(checkNewPassword('kısa1')).toBe(t.validation.passwordWeak)
    expect(checkNewPassword('sadeceharfler')).toBe(t.validation.passwordWeak)
    expect(checkNewPassword('1234567890')).toBe(t.validation.passwordWeak)
    expect(checkNewPassword('a1' + 'x'.repeat(127))).toBe(t.validation.passwordWeak)
  })
})

describe('birth date', () => {
  it('needs a full date, not in the future, and 18 or older', () => {
    expect(checkBirthDate('', TODAY)).toBe(t.validation.birthDateRequired)
    expect(checkBirthDate('2030-01-01', TODAY)).toBe(t.validation.birthDateInvalid)
    expect(checkBirthDate('1899-12-31', TODAY)).toBe(t.validation.birthDateInvalid)
    expect(checkBirthDate('2008-12-07', TODAY)).toBe(t.register.adultNote)
    expect(checkBirthDate('2008-12-06', TODAY)).toBeNull()
    // 22.30 UTC on the 5th is already the 6th in Türkiye
    expect(checkBirthDate('2008-12-06', new Date('2026-12-05T22:30:00Z'))).toBeNull()
    expect(checkBirthDate('2008-12-06', new Date('2026-12-05T20:30:00Z'))).toBe(t.register.adultNote)
  })
})
