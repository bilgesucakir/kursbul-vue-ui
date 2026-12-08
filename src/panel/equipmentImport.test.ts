import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import type { EquipmentImportCheck, EquipmentImportRow } from '@/api/types'
import { setLang, t } from '@/i18n'
import {
  confirmRequest,
  importResultText,
  initialSkips,
  joinLines,
  mergedNote,
  planImport,
  rowStatusText,
  summarySections,
  withSkip,
} from './equipmentImport'

beforeAll(() => setLang('tr'))
afterEach(() => setLang('tr'))

const row = (over: Partial<EquipmentImportRow>): EquipmentImportRow => ({
  line: 2, name: 'Forma', quantity: 20, note: null, status: 'NEW', itemId: null, currentTotal: null, newTotal: 20, mergedLines: null,
  errorCode: null, message: null, skipped: false, ...over,
})
const exists = (line: number, name: string, current: number, quantity: number, over: Partial<EquipmentImportRow> = {}) =>
  row({ line, name, quantity, status: 'EXISTS', itemId: `id-${line}`, currentTotal: current, newTotal: current + quantity, ...over })
const error = (line: number, message: string) => row({ line, name: null, quantity: null, status: 'ERROR', errorCode: 'QUANTITY_NOT_A_NUMBER', message, newTotal: null })

/** The example of doc 29: 3 new, 2 raised, 1 to skip (Krampon), 1 error; 12 rows in the file (some merged). */
function docCheck(): EquipmentImportCheck {
  return {
    checkToken: 'tok',
    rowCount: 12,
    rows: [
      row({ line: 2, name: 'Antrenman çantası', quantity: 50, newTotal: 50 }),
      row({ line: 3, name: 'Kaval çorap', quantity: 100, newTotal: 100 }),
      row({ line: 4, name: 'Su matarası', quantity: 40, newTotal: 40 }),
      exists(5, 'Forma', 30, 20),
      exists(6, 'Top', 12, 8),
      exists(7, 'Krampon', 4, 2),
      error(8, 'Satır 8: Adet bir sayı değil.'),
    ],
    summary: {} as EquipmentImportCheck['summary'],
  }
}

describe('planImport', () => {
  it('sorts the rows into new, raised, skipped and errors; nothing is skipped to begin with', () => {
    const check = docCheck()
    const skipped = initialSkips(check)
    expect(skipped.size).toBe(0)
    const plan = planImport(check, skipped)
    expect(plan.fileRows).toBe(12)
    expect(plan.created.map((c) => c.name)).toEqual(['Antrenman çantası', 'Kaval çorap', 'Su matarası'])
    expect(plan.increases.map((i) => [i.name, i.currentTotal, i.newTotal])).toEqual([['Forma', 30, 50], ['Top', 12, 20], ['Krampon', 4, 6]])
    expect(plan.skipped).toEqual([])
    expect(plan.errors).toEqual([{ line: 8, message: 'Satır 8: Adet bir sayı değil.' }])
    expect(plan.canConfirm).toBe(true)
  })

  it('moves a row to "skipped" when the person switches it to Atla, and back', () => {
    const check = docCheck()
    const skipped = withSkip(new Set(), 7, true)
    const plan = planImport(check, skipped)
    expect(plan.skipped).toEqual([{ line: 7, name: 'Krampon' }])
    expect(plan.increases.map((i) => i.name)).toEqual(['Forma', 'Top'])
    expect(planImport(check, withSkip(skipped, 7, false)).skipped).toEqual([])
    expect(skipped.has(7)).toBe(true) // withSkip never changes the set it was given
  })

  it('counts an existing row with quantity 0 as unchanged, not as a raise', () => {
    const check: EquipmentImportCheck = { ...docCheck(), rows: [exists(2, 'Top', 12, 0), row({ line: 3, name: 'Düdük', quantity: 5, newTotal: 5 })] }
    const plan = planImport(check, new Set())
    expect(plan.unchanged).toEqual([{ line: 2, name: 'Top' }])
    expect(plan.increases).toEqual([])
    expect(plan.created).toHaveLength(1)
    expect(plan.canConfirm).toBe(true)
  })

  it('a new type with quantity 0 is still added', () => {
    const plan = planImport({ ...docCheck(), rows: [row({ line: 2, name: 'Yeni', quantity: 0, newTotal: 0 })] }, new Set())
    expect(plan.created).toEqual([{ line: 2, name: 'Yeni', quantity: 0 }])
    expect(plan.canConfirm).toBe(true)
  })

  it('offers no confirm when every row is an error', () => {
    const plan = planImport({ ...docCheck(), rows: [error(2, 'a'), error(3, 'b')] }, new Set())
    expect(plan.canConfirm).toBe(false)
    expect(plan.errors).toHaveLength(2)
  })

  it('offers no confirm when everything is skipped, or only zero-quantity existing rows are left', () => {
    const check: EquipmentImportCheck = { ...docCheck(), rows: [exists(2, 'Forma', 30, 20), exists(3, 'Top', 12, 0), error(4, 'x')] }
    expect(planImport(check, new Set([2])).canConfirm).toBe(false)
    expect(planImport(check, new Set()).canConfirm).toBe(true)
    expect(planImport(check, new Set([2, 3])).skipped.map((s) => s.name)).toEqual(['Forma', 'Top'])
  })

  it('lists merged rows (the same name on several lines) and leaves out a skipped one', () => {
    const check: EquipmentImportCheck = {
      ...docCheck(),
      rows: [exists(3, 'Forma', 5, 25, { mergedLines: [3, 9] }), row({ line: 4, name: 'Top', quantity: 3, newTotal: 3, mergedLines: [4, 6, 8] })],
    }
    const plan = planImport(check, new Set())
    expect(plan.merged).toEqual([
      { line: 3, name: 'Forma', lines: [3, 9], quantity: 25 },
      { line: 4, name: 'Top', lines: [4, 6, 8], quantity: 3 },
    ])
    expect(planImport(check, new Set([3])).merged.map((m) => m.name)).toEqual(['Top'])
  })

  it('honours a row the API already marked as skipped', () => {
    const check: EquipmentImportCheck = { ...docCheck(), rows: [exists(2, 'Forma', 30, 20, { skipped: true }), error(3, 'x')] }
    expect([...initialSkips(check)]).toEqual([2])
  })
})

describe('summarySections (the words of doc 29)', () => {
  it('says what will happen, in the order of the plan', () => {
    const plan = planImport(docCheck(), withSkip(new Set(), 7, true))
    const s = summarySections(plan)
    expect(s.map((x) => x.kind)).toEqual(['new', 'increase', 'skipped', 'error'])
    expect(s[0]).toMatchObject({ heading: '3 yeni malzeme tipi eklenecek:', inline: true, items: ['Antrenman çantası (50)', 'Kaval çorap (100)', 'Su matarası (40)'] })
    expect(s[1]).toMatchObject({ heading: '2 malzemenin adedi artacak:', inline: false, items: ['Forma: 30 → 50', 'Top: 12 → 20'] })
    expect(s[2]).toMatchObject({ heading: '1 satır atlanacak (siz atladınız):', items: ['Krampon'] })
    expect(s[3]).toMatchObject({ heading: '1 satırda hata var, içe aktarılmayacak:', items: ['Satır 8: Adet bir sayı değil.'] })
    expect(t.equipment.import.found(plan.fileRows)).toBe('Dosyada 12 satır bulundu.')
  })

  it('follows the switches: skipping a row moves it from "artacak" to "atlanacak"', () => {
    const check = docCheck()
    const before = summarySections(planImport(check, new Set()))
    expect(before.find((x) => x.kind === 'increase')!.heading).toBe('3 malzemenin adedi artacak:')
    expect(before.find((x) => x.kind === 'skipped')).toBeUndefined()
    const after = summarySections(planImport(check, new Set([5, 6, 7])))
    expect(after.find((x) => x.kind === 'increase')).toBeUndefined()
    expect(after.find((x) => x.kind === 'skipped')!.heading).toBe('3 satır atlanacak (siz atladınız):')
  })

  it('leaves out sections that are empty and shows the zero-quantity and merged ones', () => {
    const check: EquipmentImportCheck = { ...docCheck(), rows: [exists(3, 'Forma', 5, 25, { mergedLines: [3, 9] }), exists(4, 'Top', 12, 0)] }
    const s = summarySections(planImport(check, new Set()))
    expect(s.map((x) => x.kind)).toEqual(['increase', 'unchanged', 'merged'])
    expect(s[0]!.items).toEqual(['Forma: 5 → 30'])
    expect(s[1]).toMatchObject({ heading: '1 malzemenin adedi değişmeyecek (adet 0):', items: ['Top'] })
    expect(s[2]!.items).toEqual(['Forma: satır 3 ve 9, toplam 25'])
  })

  it('has the right plurals in English', () => {
    setLang('en')
    const one: EquipmentImportCheck = { ...docCheck(), rowCount: 1, rows: [row({ line: 2, name: 'Top', quantity: 3, newTotal: 3 }), error(3, 'Row 3: x')] }
    const s1 = summarySections(planImport(one, new Set()))
    expect(s1[0]!.heading).toBe('1 new item type will be added:')
    expect(s1[1]!.heading).toBe('1 row has an error and will not be imported:')
    expect(t.equipment.import.found(1)).toBe('Found 1 row in the file.')
    const many = summarySections(planImport(docCheck(), new Set([7])))
    expect(many.map((x) => x.heading)).toEqual([
      '3 new item types will be added:',
      'The quantity of 2 items will go up:',
      '1 row will be skipped (you skipped it):',
      '1 row has an error and will not be imported:',
    ])
    expect(t.equipment.import.found(12)).toBe('Found 12 rows in the file.')
    expect(JSON.stringify(summarySections(planImport(docCheck(), new Set([5, 6, 7]))))).toContain('3 rows will be skipped (you skipped them):')
  })
})

describe('confirmRequest', () => {
  it('sends every row that is not an error, skipped ones with skip true, and the token', () => {
    const check = docCheck()
    check.rows[3] = exists(5, 'Forma', 30, 20, { note: 'Yeni sipariş' })
    const req = confirmRequest(check, new Set([7]))
    expect(req.checkToken).toBe('tok')
    expect(req.rows).toHaveLength(6)
    expect(req.rows.map((r) => r.line)).toEqual([2, 3, 4, 5, 6, 7])
    expect(req.rows.find((r) => r.line === 7)).toEqual({ line: 7, name: 'Krampon', quantity: 2, note: null, skip: true })
    expect(req.rows.find((r) => r.line === 5)).toEqual({ line: 5, name: 'Forma', quantity: 20, note: 'Yeni sipariş', skip: false })
    expect(req.rows.every((r) => r.line !== 8)).toBe(true)
  })
})

describe('rows in the preview', () => {
  it('says Yeni, Var: 30 → 50, the skipped state and the API message of an error', () => {
    expect(rowStatusText(row({}), new Set())).toBe('Yeni')
    expect(rowStatusText(exists(5, 'Forma', 30, 20), new Set())).toBe('Var: 30 → 50')
    expect(rowStatusText(exists(5, 'Forma', 30, 20), new Set([5]))).toBe('Var: 30, atlanacak')
    expect(rowStatusText(error(8, 'Satır 8: Adet bir sayı değil.'), new Set())).toBe('Satır 8: Adet bir sayı değil.')
  })
  it('says which lines were merged', () => {
    expect(mergedNote(row({ mergedLines: [3, 9], quantity: 25 }))).toBe('Satır 3 ve 9 birleştirildi, toplam 25')
    expect(mergedNote(row({ mergedLines: [3, 5, 9], quantity: 25 }))).toBe('Satır 3, 5 ve 9 birleştirildi, toplam 25')
    expect(mergedNote(row({ mergedLines: null }))).toBe('')
    setLang('en')
    expect(mergedNote(row({ mergedLines: [3, 9], quantity: 25 }))).toBe('Rows 3 and 9 were merged, total 25')
  })
  it('joins lines in order', () => {
    expect(joinLines([9, 3])).toBe('3 ve 9')
    expect(joinLines([4])).toBe('4')
  })
})

describe('importResultText', () => {
  it('says what was done, leaving out zeros', () => {
    expect(importResultText({ createdCount: 3, increasedCount: 2, skippedCount: 1, unchangedCount: 0, addedQuantity: 9 })).toBe(
      '3 malzeme tipi eklendi, 2 malzemenin adedi artırıldı, 1 satır atlandı.',
    )
    expect(importResultText({ createdCount: 0, increasedCount: 2, skippedCount: 0, unchangedCount: 1, addedQuantity: 9 })).toBe(
      '2 malzemenin adedi artırıldı, 1 malzemenin adedi değişmedi.',
    )
    expect(importResultText({ createdCount: 0, increasedCount: 0, skippedCount: 0, unchangedCount: 0, addedQuantity: 0 })).toBe(t.equipment.import.doneNothing)
  })
  it('has the right plurals in English', () => {
    setLang('en')
    expect(importResultText({ createdCount: 1, increasedCount: 2, skippedCount: 1, unchangedCount: 0, addedQuantity: 9 })).toBe(
      '1 item type was added, the quantity of 2 items was increased, 1 row was skipped.',
    )
    expect(importResultText({ createdCount: 0, increasedCount: 1, skippedCount: 0, unchangedCount: 0, addedQuantity: 3 })).toBe('The quantity of 1 item was increased.')
  })
})
