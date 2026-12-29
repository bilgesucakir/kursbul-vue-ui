import { beforeAll, describe, expect, it } from 'vitest'
import { setLang, t } from '@/i18n'
import {
  addStudentRow,
  checkAdjust,
  emptyGiveForm,
  emptyItemForm,
  fileProblem,
  giveSum,
  hasGiveErrors,
  increaseNewTotal,
  MAX_FILE_BYTES,
  noteFromQuery,
  parseCount,
  quantityFromQuery,
  removeStudentRow,
  safeFromPath,
  toCreateRequest,
  toGiveRequest,
  toReturnRequest,
  totalPagesOf,
  validateGive,
  validateIncrease,
  validateItem,
  validateReturn,
} from './equipmentForm'
import type { GiveForm } from './equipmentForm'

beforeAll(() => setLang('tr'))

const TODAY = '2026-12-08'

describe('parseCount', () => {
  it('reads whole numbers written with digits', () => {
    expect(parseCount('50')).toEqual({ ok: true, value: 50 })
    expect(parseCount('  7 ')).toEqual({ ok: true, value: 7 })
    expect(parseCount('0')).toEqual({ ok: true, value: 0 })
  })
  it('refuses empty, signs, decimals, thousands marks and text', () => {
    expect(parseCount('')).toEqual({ ok: false, reason: 'empty' })
    for (const s of ['-3', '2.5', '2,5', '1.000', '1 000', 'on', '+4', '12345678901']) expect(parseCount(s), s).toEqual({ ok: false, reason: 'invalid' })
  })
})

describe('totalPagesOf', () => {
  it('uses the API total when it is there, else works it out', () => {
    expect(totalPagesOf({ size: 20, totalElements: 45, totalPages: 9 })).toBe(9)
    expect(totalPagesOf({ size: 20, totalElements: 45 })).toBe(3)
    expect(totalPagesOf({ size: 20, totalElements: 0 })).toBe(0)
    expect(totalPagesOf({ size: 0, totalElements: 5 })).toBe(0)
  })
})

describe('Malzeme ekle', () => {
  it('needs a name and a whole number, the note is optional', () => {
    const e = validateItem(emptyItemForm())
    expect(e.name).toBe(t.equipment.v.nameRequired)
    expect(e.quantity).toBe(t.equipment.v.quantityRequired)
    expect(e.note).toBeUndefined()
    expect(validateItem({ name: 'Forma', quantity: '0', note: '' })).toEqual({})
  })
  it('trims the name, counts 100 characters and 0 to 1 000 000', () => {
    expect(validateItem({ name: '   ', quantity: '1', note: '' }).name).toBe(t.equipment.v.nameRequired)
    expect(validateItem({ name: ' ' + 'ğ'.repeat(100) + ' ', quantity: '1', note: '' }).name).toBeUndefined()
    expect(validateItem({ name: 'x'.repeat(101), quantity: '1', note: '' }).name).toBe(t.equipment.v.nameTooLong(100))
    expect(validateItem({ name: 'Forma', quantity: '1000000', note: '' }).quantity).toBeUndefined()
    expect(validateItem({ name: 'Forma', quantity: '1000001', note: '' }).quantity).toBe(t.equipment.v.quantityRange(0, 1_000_000))
    for (const quantity of ['-5', '10000000000']) expect(validateItem({ name: 'Forma', quantity, note: '' }).quantity, quantity).toBe(t.equipment.v.quantityRange(0, 1_000_000))
    expect(validateItem({ name: 'Forma', quantity: '2.5', note: '' }).quantity).toBe(t.equipment.v.quantityInvalid)
    expect(validateItem({ name: 'Forma', quantity: '1', note: 'x'.repeat(501) }).note).toBe(t.equipment.v.noteTooLong(500))
  })
  it('builds the request: name trimmed (inner spaces kept), empty note left out', () => {
    expect(toCreateRequest({ name: '  Krampon  38 ', quantity: ' 12 ', note: ' ' })).toEqual({ name: 'Krampon  38', quantity: 12 })
    expect(toCreateRequest({ name: 'Forma', quantity: '30', note: ' Yeni ' })).toEqual({ name: 'Forma', quantity: 30, note: 'Yeni' })
  })
})

describe('Adet artır', () => {
  it('shows the new total only for a usable number', () => {
    expect(increaseNewTotal(30, '20')).toBe(50)
    expect(increaseNewTotal(30, '')).toBeNull()
    expect(increaseNewTotal(30, '0')).toBeNull()
    expect(increaseNewTotal(30, 'abc')).toBeNull()
    expect(increaseNewTotal(30, '1000001')).toBeNull()
  })
  it('wants 1 to 1 000 000 and a total of at most 10 000 000', () => {
    expect(validateIncrease({ quantity: '20', note: '' }, 30)).toEqual({})
    expect(validateIncrease({ quantity: '0', note: '' }, 30).quantity).toBe(t.equipment.v.quantityRange(1, 1_000_000))
    expect(validateIncrease({ quantity: '', note: '' }, 30).quantity).toBe(t.equipment.v.quantityRequired)
    expect(validateIncrease({ quantity: '1000', note: '' }, 9_999_500).quantity).toBe(t.equipment.v.totalTooLarge(10_000_000))
    expect(validateIncrease({ quantity: '500', note: '' }, 9_999_500).quantity).toBeUndefined()
  })
})

describe('Sayımı düzelt', () => {
  it('needs a reason first', () => {
    const c = checkAdjust({ reason: '', amount: '1', note: '' }, 30, 4)
    expect(c.errors.reason).toBe(t.equipment.adjust.reasonRequired)
    expect(c.delta).toBeNull()
  })
  it('LOST and DAMAGED lower the total by the typed number (a negative delta)', () => {
    const c = checkAdjust({ reason: 'LOST', amount: '2', note: '' }, 30, 4)
    expect(c.errors).toEqual({})
    expect(c.delta).toBe(-2)
    expect(c.newTotal).toBe(28)
    expect(checkAdjust({ reason: 'DAMAGED', amount: '1', note: '' }, 30, 4).delta).toBe(-1)
  })
  it('refuses 0, a total below the pieces with students, and below zero', () => {
    expect(checkAdjust({ reason: 'LOST', amount: '0', note: '' }, 30, 4).errors.amount).toBeTruthy()
    expect(checkAdjust({ reason: 'LOST', amount: '27', note: '' }, 30, 4).errors.amount).toBe(t.equipment.adjust.belowOut(4))
    expect(checkAdjust({ reason: 'LOST', amount: '26', note: '' }, 30, 4).errors.amount).toBeUndefined()
    expect(checkAdjust({ reason: 'LOST', amount: '31', note: '' }, 30, 0).errors.amount).toBe(t.equipment.adjust.belowZero)
    expect(checkAdjust({ reason: 'LOST', amount: 'x', note: '' }, 30, 0).errors.amount).toBe(t.equipment.v.quantityInvalid)
    expect(checkAdjust({ reason: 'LOST', amount: '', note: '' }, 30, 0).errors.amount).toBe(t.equipment.adjust.amountRequired)
  })
  it('COUNT_CORRECTION takes the correct total: up or down, never the same, never below the pieces with students', () => {
    const up = checkAdjust({ reason: 'COUNT_CORRECTION', amount: '35', note: '' }, 30, 4)
    expect(up.delta).toBe(5)
    expect(up.newTotal).toBe(35)
    expect(checkAdjust({ reason: 'COUNT_CORRECTION', amount: '25', note: '' }, 30, 4).delta).toBe(-5)
    expect(checkAdjust({ reason: 'COUNT_CORRECTION', amount: '30', note: '' }, 30, 4).errors.amount).toBe(t.equipment.adjust.same)
    expect(checkAdjust({ reason: 'COUNT_CORRECTION', amount: '3', note: '' }, 30, 4).errors.amount).toBe(t.equipment.adjust.belowOut(4))
    expect(checkAdjust({ reason: 'COUNT_CORRECTION', amount: '4', note: '' }, 30, 4).delta).toBe(-26)
    expect(checkAdjust({ reason: 'COUNT_CORRECTION', amount: '10000001', note: '' }, 30, 4).errors.amount).toBeTruthy()
  })
})

const student = (id: string, name = 'Ayşe Yılmaz') => ({ id, name })
function giveForm(over: Partial<GiveForm> = {}): GiveForm {
  return { ...emptyGiveForm(TODAY), returnable: true, rows: addStudentRow([], student('s1')), ...over }
}

describe('Ver', () => {
  it('starts with no choice of loan or gift and today as the day', () => {
    const f = emptyGiveForm(TODAY)
    expect(f.returnable).toBeNull()
    expect(f.givenOn).toBe(TODAY)
    expect(validateGive(f, 18, TODAY).returnable).toBe(t.equipment.give.kindRequired)
  })
  it('adds a student once with quantity 1, removes one, at most 200', () => {
    let rows = addStudentRow([], student('a'))
    rows = addStudentRow(rows, student('a'))
    expect(rows).toHaveLength(1)
    expect(rows[0]!.quantity).toBe('1')
    rows = addStudentRow(rows, student('b'))
    expect(removeStudentRow(rows, 'a').map((r) => r.studentId)).toEqual(['b'])
    const full = Array.from({ length: 200 }, (_, i) => ({ studentId: `s${i}`, name: 'x', quantity: '1' }))
    expect(addStudentRow(full, student('extra'))).toBe(full)
  })
  it('needs a student, or a course in course mode', () => {
    expect(validateGive(giveForm({ rows: [] }), 18, TODAY).who).toBe(t.equipment.give.needStudent)
    expect(validateGive(giveForm({ mode: 'course', rows: [] }), 18, TODAY).courseId).toBe(t.equipment.give.needCourse)
    expect(hasGiveErrors(validateGive(giveForm({ mode: 'course', courseId: 'c1', rows: [] }), 18, TODAY))).toBe(false)
  })
  it('checks each quantity and refuses a sum larger than what is in storage', () => {
    const rows = [
      { studentId: 'a', name: 'A', quantity: '10' },
      { studentId: 'b', name: 'B', quantity: '9' },
    ]
    expect(giveSum(giveForm({ rows }))).toBe(19)
    expect(validateGive(giveForm({ rows }), 18, TODAY).sum).toBe(t.equipment.give.tooMuch(19, 18))
    expect(validateGive(giveForm({ rows }), 19, TODAY).sum).toBeUndefined()
    const bad = [{ studentId: 'a', name: 'A', quantity: '0' }, { studentId: 'b', name: 'B', quantity: 'x' }]
    const e = validateGive(giveForm({ rows: bad }), 18, TODAY)
    expect(e.rows.a).toBeTruthy()
    expect(e.rows.b).toBe(t.equipment.v.quantityInvalid)
    expect(e.sum).toBeUndefined()
  })
  it('a course quantity cannot be more than is in storage', () => {
    const f = giveForm({ mode: 'course', courseId: 'c1', rows: [], courseQuantity: '19' })
    expect(validateGive(f, 18, TODAY).courseQuantity).toBe(t.equipment.give.tooMuch(19, 18))
    expect(validateGive({ ...f, courseQuantity: '18' }, 18, TODAY).courseQuantity).toBeUndefined()
  })
  it('the given-on day is not in the future; the expected day is not before it and only counts for a loan', () => {
    expect(validateGive(giveForm({ givenOn: '2026-12-09' }), 18, TODAY).givenOn).toBe(t.equipment.give.givenOnFuture)
    expect(validateGive(giveForm({ givenOn: 'soon' }), 18, TODAY).givenOn).toBe(t.equipment.v.dateInvalid)
    expect(validateGive(giveForm({ givenOn: '2026-12-05', expectedBackOn: '2026-12-04' }), 18, TODAY).expectedBackOn).toBe(t.equipment.give.expectedBeforeGiven)
    expect(validateGive(giveForm({ givenOn: '2026-12-05', expectedBackOn: '2026-12-05' }), 18, TODAY).expectedBackOn).toBeUndefined()
    expect(validateGive(giveForm({ givenOn: '', expectedBackOn: '2026-12-07' }), 18, TODAY).expectedBackOn).toBe(t.equipment.give.expectedBeforeGiven)
    expect(validateGive(giveForm({ returnable: false, givenOn: '2026-12-05', expectedBackOn: '2026-12-01' }), 18, TODAY).expectedBackOn).toBeUndefined()
  })
  it('builds the request for students: no expected day for a gift, empty fields left out', () => {
    const loan = toGiveRequest(giveForm({ expectedBackOn: '2026-12-20', note: ' Sezon ' }))
    expect(loan).toEqual({
      kind: 'students',
      body: { returnable: true, givenOn: TODAY, expectedBackOn: '2026-12-20', note: 'Sezon', students: [{ studentId: 's1', quantity: 1 }] },
    })
    const gift = toGiveRequest(giveForm({ returnable: false, expectedBackOn: '2026-12-20', givenOn: '' }))
    expect(gift.kind).toBe('students')
    expect(gift.body).toEqual({ returnable: false, students: [{ studentId: 's1', quantity: 1 }] })
  })
  it('builds the request for a course', () => {
    expect(toGiveRequest(giveForm({ mode: 'course', courseId: 'c9', courseQuantity: '2', rows: [] }))).toEqual({
      kind: 'course',
      body: { courseId: 'c9', quantity: 2, returnable: true, givenOn: TODAY },
    })
  })
})

describe('Geri al', () => {
  const ok = { quantity: '2', condition: 'SAGLAM' as const, returnedOn: TODAY }
  it('needs 1 to the outstanding quantity and a condition', () => {
    expect(validateReturn(ok, 3, TODAY)).toEqual({})
    expect(validateReturn({ ...ok, quantity: '0' }, 3, TODAY).quantity).toBe(t.equipment.ret.quantityRange(3))
    expect(validateReturn({ ...ok, quantity: '4' }, 3, TODAY).quantity).toBe(t.equipment.ret.quantityRange(3))
    expect(validateReturn({ ...ok, quantity: '' }, 3, TODAY).quantity).toBe(t.equipment.v.quantityRequired)
    expect(validateReturn({ ...ok, condition: '' }, 3, TODAY).condition).toBe(t.equipment.ret.conditionRequired)
  })
  it('the day is not in the future', () => {
    expect(validateReturn({ ...ok, returnedOn: '2026-12-09' }, 3, TODAY).returnedOn).toBe(t.equipment.ret.returnedOnFuture)
    expect(validateReturn({ ...ok, returnedOn: '' }, 3, TODAY)).toEqual({})
  })
  it('builds the request', () => {
    expect(toReturnRequest(ok)).toEqual({ quantity: 2, condition: 'SAGLAM', returnedOn: TODAY })
    expect(toReturnRequest({ ...ok, condition: 'KAYIP', returnedOn: '' })).toEqual({ quantity: 2, condition: 'KAYIP' })
  })
})

describe('safeFromPath', () => {
  it('keeps an address inside the panel', () => {
    expect(safeFromPath('/panel/equipment', '/x')).toBe('/panel/equipment')
    expect(safeFromPath('/panel/students/abc?page=2', '/x')).toBe('/panel/students/abc?page=2')
    expect(safeFromPath('/panel', '/x')).toBe('/panel')
    expect(safeFromPath(['/panel/equipment'], '/x')).toBe('/panel/equipment')
  })
  it('falls back for everything else', () => {
    for (const bad of ['', undefined, null, 'https://evil.example', '//evil.example', '/\\evil.example', '/panelx', '/panel/../login', '/panel//evil.example', 'panel/equipment', '/login', '/panel/a b', 'javascript:alert(1)', '/panel/\nx', '/' + 'a'.repeat(400)]) {
      expect(safeFromPath(bad, '/fallback'), String(bad)).toBe('/fallback')
    }
  })
})

describe('pre-filled values from the address', () => {
  it('takes a quantity of 1 to 1 000 000 only', () => {
    expect(quantityFromQuery('20')).toBe('20')
    expect(quantityFromQuery('0')).toBe('')
    expect(quantityFromQuery('1000001')).toBe('')
    expect(quantityFromQuery('2e3')).toBe('')
    expect(quantityFromQuery(undefined)).toBe('')
  })
  it('cuts a note to 500 characters', () => {
    expect(noteFromQuery('Yeni')).toBe('Yeni')
    expect(noteFromQuery('x'.repeat(600))).toHaveLength(500)
    expect(noteFromQuery(undefined)).toBe('')
  })
})

describe('fileProblem', () => {
  it('accepts .xlsx and .csv up to 1 MB in any letter case', () => {
    expect(fileProblem({ name: 'malzeme.xlsx', size: 1000 })).toBeNull()
    expect(fileProblem({ name: 'MALZEME.CSV', size: MAX_FILE_BYTES })).toBeNull()
  })
  it('refuses another type first, then a size over 1 MB', () => {
    expect(fileProblem({ name: 'malzeme.txt', size: 10 })).toBe('type')
    expect(fileProblem({ name: 'malzeme.xls', size: 10 })).toBe('type')
    expect(fileProblem({ name: 'malzeme.xlsx.exe', size: 10 })).toBe('type')
    expect(fileProblem({ name: 'malzeme', size: 10 })).toBe('type')
    expect(fileProblem({ name: 'malzeme.xlsx', size: MAX_FILE_BYTES + 1 })).toBe('size')
    expect(fileProblem({ name: 'malzeme.txt', size: MAX_FILE_BYTES + 1 })).toBe('type')
  })
})
