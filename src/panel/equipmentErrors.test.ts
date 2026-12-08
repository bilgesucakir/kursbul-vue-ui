import { beforeAll, describe, expect, it } from 'vitest'
import { ApiError } from '@/api/client'
import { setLang, t } from '@/i18n'
import { checkFromError, equipmentErrorMessage, existingFromError } from './equipmentErrors'
import { equipmentFlashText, setEquipmentFlash, takeEquipmentFlash } from './equipmentFlash'

beforeAll(() => setLang('tr'))

const err = (status: number, code: string, details: Record<string, unknown> | null = null) => new ApiError(status, code, 'server text', null, details)

describe('equipmentErrorMessage', () => {
  it('says how many are in storage for EQUIPMENT_NOT_AVAILABLE', () => {
    const e = err(409, 'EQUIPMENT_NOT_AVAILABLE', { availableQuantity: 18, requestedQuantity: 25 })
    expect(equipmentErrorMessage(e)).toBe('Depoda 18 adet var, siz 25 adet istediniz. Adetleri azaltın.')
  })
  it('falls back to the plain words when the numbers are missing or wrong', () => {
    expect(equipmentErrorMessage(err(409, 'EQUIPMENT_NOT_AVAILABLE'))).toBe(t.errors.byCode.EQUIPMENT_NOT_AVAILABLE)
    expect(equipmentErrorMessage(err(409, 'EQUIPMENT_NOT_AVAILABLE', { availableQuantity: 'x', requestedQuantity: 1 }))).toBe(t.errors.byCode.EQUIPMENT_NOT_AVAILABLE)
    expect(equipmentErrorMessage(err(409, 'EQUIPMENT_RETURN_TOO_MANY'))).toBe(t.errors.byCode.EQUIPMENT_RETURN_TOO_MANY)
    expect(equipmentErrorMessage(new Error('x'))).toBe(t.errors.generic)
  })
  it('never shows the server text', () => {
    expect(equipmentErrorMessage(err(409, 'EQUIPMENT_ALREADY_EXISTS'))).not.toContain('server text')
  })
})

describe('details of the errors', () => {
  it('reads the existing item of EQUIPMENT_ALREADY_EXISTS', () => {
    const e = err(409, 'EQUIPMENT_ALREADY_EXISTS', { existing: { id: 'i1', name: 'Forma', totalQuantity: 30 } })
    expect(existingFromError(e)).toEqual({ id: 'i1', name: 'Forma', totalQuantity: 30 })
  })
  it('returns null for another code or a wrong shape', () => {
    expect(existingFromError(err(409, 'STALE_VERSION', { existing: { id: 'i1', name: 'Forma', totalQuantity: 30 } }))).toBeNull()
    expect(existingFromError(err(409, 'EQUIPMENT_ALREADY_EXISTS'))).toBeNull()
    expect(existingFromError(err(409, 'EQUIPMENT_ALREADY_EXISTS', { existing: { id: 1, name: 'Forma', totalQuantity: 30 } }))).toBeNull()
    expect(existingFromError(new Error('x'))).toBeNull()
  })
  it('reads the fresh check of EQUIPMENT_STOCK_CHANGED, only when it has the shape of one', () => {
    const check = { checkToken: 'new', rowCount: 1, rows: [], summary: {} }
    expect(checkFromError(err(409, 'EQUIPMENT_STOCK_CHANGED', { check }))).toEqual(check)
    expect(checkFromError(err(409, 'EQUIPMENT_STOCK_CHANGED', { check: { rows: [] } }))).toBeNull()
    expect(checkFromError(err(409, 'EQUIPMENT_STOCK_CHANGED'))).toBeNull()
    expect(checkFromError(err(409, 'STALE_VERSION', { check }))).toBeNull()
  })
})

describe('the message after a save', () => {
  it('is taken once and said in the active language', () => {
    setEquipmentFlash({ kind: 'increased', name: 'Forma', from: 30, to: 50 })
    const f = takeEquipmentFlash()!
    expect(equipmentFlashText(f)).toBe('Forma: 30 → 50')
    expect(takeEquipmentFlash()).toBeNull()
  })
  it('has a text for every kind', () => {
    expect(equipmentFlashText({ kind: 'created', name: 'Forma', quantity: 30 })).toBe('Forma eklendi (30 adet).')
    expect(equipmentFlashText({ kind: 'given', name: 'Forma', quantity: 3, students: 2, returnable: true })).toBe('Forma: 2 öğrenciye toplam 3 adet verildi (geri alınacak).')
    expect(equipmentFlashText({ kind: 'returned', name: 'Forma', quantity: 1 })).toBe('Forma: 1 adet geri alındı.')
    expect(equipmentFlashText({ kind: 'deleted', name: 'Forma' })).toBe('Forma silindi.')
    expect(equipmentFlashText({ kind: 'adjusted', name: 'Forma', from: 30, to: 28 })).toBe('Forma: 30 → 28')
  })
})
