import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import type { EquipmentHistoryEntry } from '@/api/types'
import { setLang } from '@/i18n'
import { describeHistory } from './equipmentHistory'

beforeAll(() => setLang('tr'))
afterEach(() => setLang('tr'))

const adj = (over: Partial<EquipmentHistoryEntry>): EquipmentHistoryEntry => ({
  type: 'ADJUSTMENT', id: 'a1', at: '2026-12-07T10:00:00Z', byName: 'Ece Hoca', note: null, reason: 'PURCHASED', delta: 20, totalAfter: 50,
  adjustedOn: '2026-12-07', loanId: null, ...over,
})
const loan = (over: Partial<EquipmentHistoryEntry>): EquipmentHistoryEntry => ({
  type: 'LOAN', id: 'l1', at: '2026-12-07T10:00:00Z', byName: 'Ece Hoca', note: null, studentId: 's1', firstName: 'Ece', lastName: 'Yılmaz', quantity: 2,
  returnable: true, status: 'OPEN', givenOn: '2026-12-07', expectedBackOn: null, returnedQuantity: 0, lostQuantity: 0, damagedQuantity: 0, returnedOn: null, returnCondition: null, ...over,
})

describe('the history in words', () => {
  it('says a purchase, an upload, a loss and a count correction with the signed change and the total', () => {
    expect(describeHistory(adj({})).text).toBe('Satın alındı +20, toplam 50')
    expect(describeHistory(adj({ reason: 'EXCEL_IMPORT', delta: 12, totalAfter: 62 })).text).toBe('Excel’den yüklendi +12, toplam 62')
    expect(describeHistory(adj({ reason: 'LOST', delta: -1, totalAfter: 61 })).text).toBe('Kayboldu −1, toplam 61')
    expect(describeHistory(adj({ reason: 'DAMAGED', delta: -3, totalAfter: 58 })).text).toBe('Hasarlı, kullanılamaz −3, toplam 58')
    expect(describeHistory(adj({ reason: 'COUNT_CORRECTION', delta: 4, totalAfter: 62 })).text).toBe('Sayım düzeltmesi +4, toplam 62')
    expect(describeHistory(adj({ reason: 'GIVEN_AWAY', delta: -2, totalAfter: 60 })).text).toBe('Geri alınmamak üzere verildi −2, toplam 60')
    expect(describeHistory(adj({ reason: 'LOST_ON_RETURN', delta: -1, totalAfter: 59 })).text).toBe('Geri alırken kayıp −1, toplam 59')
  })

  it('says a loan with the student, the number and whether it comes back, and the date and the person apart', () => {
    const l = describeHistory(loan({}))
    expect(l.date).toBe('7 Aralık 2026')
    expect(l.text).toBe('Ece Yılmaz için 2 adet verildi (geri alınacak)')
    expect(l.by).toBe('Ece Hoca')
    expect(describeHistory(loan({ returnable: false, status: 'GIVEN_AWAY' })).text).toBe('Ece Yılmaz için 2 adet verildi (geri alınmayacak)')
    expect(l.text).not.toContain('·')
  })

  it('adds what came back and in what condition', () => {
    expect(describeHistory(loan({ returnedQuantity: 2 })).text).toBe('Ece Yılmaz için 2 adet verildi (geri alınacak). Geri alınan: 2 adet')
    expect(describeHistory(loan({ returnedQuantity: 2, damagedQuantity: 1, lostQuantity: 1 })).text).toBe(
      'Ece Yılmaz için 2 adet verildi (geri alınacak). Geri alınan: 2 adet (1 hasarlı, 1 kayıp)',
    )
  })

  it('has no person when the account is gone, and English words', () => {
    expect(describeHistory(adj({ byName: null })).by).toBe('')
    setLang('en')
    expect(describeHistory(adj({ reason: 'LOST', delta: -1, totalAfter: 29 })).text).toBe('Lost −1, total 29')
    expect(describeHistory(loan({ returnedQuantity: 1, lostQuantity: 1 })).text).toBe('2 given to Ece Yılmaz (to be returned). Taken back: 1 (1 lost)')
  })
})
