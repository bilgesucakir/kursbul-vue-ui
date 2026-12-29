/**
 * The small rules of the Malzeme forms (API doc 34): a whole number the way a person writes it, the checks of Malzeme ekle, Adet artır,
 * Sayımı düzelt, Ver and Geri al, and a few helpers for the addresses (the `from` page to go back to, pre-filled numbers) and the
 * upload file. The browser checks only what it can say at once; the API stays the last word on every rule (the case rules of the
 * names are Turkish-aware and belong to the API).
 */
import type {
  EquipmentAdjustReason,
  EquipmentCondition,
  EquipmentCreateRequest,
  EquipmentGiveCourseRequest,
  EquipmentGiveRequest,
  EquipmentPage,
  EquipmentReturnRequest,
} from '@/api/types'
import { t } from '@/i18n'

export const NAME_MAX = 100
export const NOTE_MAX = 500
export const QUANTITY_MAX = 1_000_000
export const TOTAL_MAX = 10_000_000
export const MAX_STUDENTS = 200
/** The upload limit of the API (413 EQUIPMENT_FILE_TOO_LARGE above it). */
export const MAX_FILE_BYTES = 1024 * 1024
export const ADJUST_REASONS: EquipmentAdjustReason[] = ['LOST', 'DAMAGED', 'COUNT_CORRECTION']
export const CONDITIONS: EquipmentCondition[] = ['SAGLAM', 'HASARLI', 'KAYIP']

const DAY = /^\d{4}-\d{2}-\d{2}$/
const chars = (s: string): number => [...s].length

// ---- numbers ----

export type CountResult = { ok: true; value: number } | { ok: false; reason: 'empty' | 'invalid' }

/** A whole number written with digits only ("50", " 50 "). No sign, no decimals, no thousands marks. */
export function parseCount(text: string): CountResult {
  const s = text.trim()
  if (!s) return { ok: false, reason: 'empty' }
  if (!/^\d{1,9}$/.test(s)) return { ok: false, reason: 'invalid' }
  return { ok: true, value: Number(s) }
}

/** The error text of a count field (`min` to `max`), or '' when it is fine. */
function countError(text: string, min: number, max: number): string {
  // below 0 or longer than a count can be: say the limits, not "write digits"
  if (/^(-\d+|\d{10,})$/.test(text.trim())) return t.equipment.v.quantityRange(min, max)
  const r = parseCount(text)
  if (!r.ok) return r.reason === 'empty' ? t.equipment.v.quantityRequired : t.equipment.v.quantityInvalid
  return r.value < min || r.value > max ? t.equipment.v.quantityRange(min, max) : ''
}

/** The number of pages: the API doc lists no `totalPages` for these lists, so it is worked out from the totals when missing. */
export function totalPagesOf(page: Pick<EquipmentPage<unknown>, 'size' | 'totalElements'> & { totalPages?: number }): number {
  if (typeof page.totalPages === 'number') return page.totalPages
  return page.size > 0 ? Math.ceil(page.totalElements / page.size) : 0
}

export function studentFullName(first: string | undefined, last: string | undefined): string {
  return `${first ?? ''} ${last ?? ''}`.trim()
}

// ---- Malzeme ekle ----

export interface ItemForm {
  name: string
  quantity: string
  note: string
}
export interface ItemErrors {
  name?: string
  quantity?: string
  note?: string
}

export const emptyItemForm = (): ItemForm => ({ name: '', quantity: '', note: '' })

/** The name and the note, which both Malzeme ekle and the edit form on the item page have. */
export function validateNameNote(form: { name: string; note: string }): Pick<ItemErrors, 'name' | 'note'> {
  const errors: Pick<ItemErrors, 'name' | 'note'> = {}
  const name = form.name.trim()
  if (!name) errors.name = t.equipment.v.nameRequired
  else if (chars(name) > NAME_MAX) errors.name = t.equipment.v.nameTooLong(NAME_MAX)
  if (chars(form.note.trim()) > NOTE_MAX) errors.note = t.equipment.v.noteTooLong(NOTE_MAX)
  return errors
}

export function validateItem(form: ItemForm): ItemErrors {
  const errors: ItemErrors = validateNameNote(form)
  const q = countError(form.quantity, 0, QUANTITY_MAX)
  if (q) errors.quantity = q
  return errors
}

/** The request of a valid form: the name trimmed at both ends (inner spaces stay), an empty note left out. */
export function toCreateRequest(form: ItemForm): EquipmentCreateRequest {
  const note = form.note.trim()
  return { name: form.name.trim(), quantity: Number(form.quantity.trim()), ...(note ? { note } : {}) }
}

/** Which field an error code of the item forms belongs under. */
export function fieldForItemErrorCode(code: string): 'name' | 'note' | null {
  if (code === 'EQUIPMENT_NAME_INVALID' || code === 'EQUIPMENT_ALREADY_EXISTS') return 'name'
  if (code === 'EQUIPMENT_NOTE_INVALID') return 'note'
  return null
}

// ---- Adet artır ----

export interface IncreaseErrors {
  quantity?: string
  note?: string
}

/** The new total while the person types, or null when the number is not usable yet. */
export function increaseNewTotal(current: number, quantity: string): number | null {
  const r = parseCount(quantity)
  return r.ok && r.value >= 1 && r.value <= QUANTITY_MAX ? current + r.value : null
}

export function validateIncrease(form: { quantity: string; note: string }, current: number): IncreaseErrors {
  const errors: IncreaseErrors = {}
  const q = countError(form.quantity, 1, QUANTITY_MAX)
  if (q) errors.quantity = q
  else if (current + Number(form.quantity.trim()) > TOTAL_MAX) errors.quantity = t.equipment.v.totalTooLarge(TOTAL_MAX)
  if (chars(form.note.trim()) > NOTE_MAX) errors.note = t.equipment.v.noteTooLong(NOTE_MAX)
  return errors
}

// ---- Sayımı düzelt ----

export interface AdjustForm {
  reason: EquipmentAdjustReason | ''
  /** LOST and DAMAGED: how many fewer. COUNT_CORRECTION: the correct total. */
  amount: string
  note: string
}
export interface AdjustCheck {
  errors: { reason?: string; amount?: string; note?: string }
  /** The signed change to send, when the number is usable. */
  delta: number | null
  /** The new total to show while typing, when the number is usable. */
  newTotal: number | null
}

/**
 * LOST and DAMAGED lower the total by what is typed; COUNT_CORRECTION takes the correct total itself (so it can go up or down).
 * The new total can never be below the pieces with students (EQUIPMENT_BELOW_OUT) or below 0.
 */
export function checkAdjust(form: AdjustForm, total: number, out: number): AdjustCheck {
  const errors: AdjustCheck['errors'] = {}
  if (chars(form.note.trim()) > NOTE_MAX) errors.note = t.equipment.v.noteTooLong(NOTE_MAX)
  if (!form.reason) {
    errors.reason = t.equipment.adjust.reasonRequired
    return { errors, delta: null, newTotal: null }
  }
  const correction = form.reason === 'COUNT_CORRECTION'
  const parsed = parseCount(form.amount)
  if (!parsed.ok) {
    errors.amount = parsed.reason === 'empty' ? t.equipment.adjust.amountRequired : t.equipment.v.quantityInvalid
    return { errors, delta: null, newTotal: null }
  }
  const value = parsed.value
  const newTotal = correction ? value : total - value
  const delta = newTotal - total
  if (!correction && value < 1) errors.amount = t.equipment.v.quantityRange(1, Math.max(1, total))
  else if (newTotal < 0) errors.amount = t.equipment.adjust.belowZero
  else if (newTotal > TOTAL_MAX) errors.amount = t.equipment.v.totalTooLarge(TOTAL_MAX)
  else if (newTotal < out) errors.amount = t.equipment.adjust.belowOut(out)
  else if (delta === 0) errors.amount = t.equipment.adjust.same
  return { errors, delta: errors.amount ? null : delta, newTotal: newTotal >= 0 && newTotal <= TOTAL_MAX ? newTotal : null }
}

// ---- Ver ----

export interface GiveRow {
  studentId: string
  /** For the screen only. */
  name: string
  quantity: string
}
export interface GiveForm {
  /** No default: the person must choose (Geri alınacak or Geri alınmayacak). */
  returnable: boolean | null
  mode: 'students' | 'course'
  rows: GiveRow[]
  courseId: string
  courseQuantity: string
  givenOn: string
  expectedBackOn: string
  note: string
}
export interface GiveErrors {
  returnable?: string
  who?: string
  /** By student id. */
  rows: Record<string, string>
  courseId?: string
  courseQuantity?: string
  sum?: string
  givenOn?: string
  expectedBackOn?: string
  note?: string
}

export const emptyGiveForm = (today: string): GiveForm => ({
  returnable: null,
  mode: 'students',
  rows: [],
  courseId: '',
  courseQuantity: '1',
  givenOn: today,
  expectedBackOn: '',
  note: '',
})

/** Adds a student with quantity 1; returns the same list when the student is already in it or the 200 are full. */
export function addStudentRow(rows: GiveRow[], student: { id: string; name: string }): GiveRow[] {
  if (rows.some((r) => r.studentId === student.id) || rows.length >= MAX_STUDENTS) return rows
  return [...rows, { studentId: student.id, name: student.name, quantity: '1' }]
}

export function removeStudentRow(rows: GiveRow[], studentId: string): GiveRow[] {
  return rows.filter((r) => r.studentId !== studentId)
}

/** The sum of the typed quantities of the chosen students (rows that are not usable count as 0); in course mode the quantity is per student. */
export function giveSum(form: GiveForm): number {
  let sum = 0
  for (const r of form.rows) {
    const p = parseCount(r.quantity)
    if (p.ok) sum += p.value
  }
  return sum
}

export function validateGive(form: GiveForm, available: number, today: string): GiveErrors {
  const errors: GiveErrors = { rows: {} }
  if (form.returnable === null) errors.returnable = t.equipment.give.kindRequired
  if (chars(form.note.trim()) > NOTE_MAX) errors.note = t.equipment.v.noteTooLong(NOTE_MAX)

  if (form.mode === 'students') {
    if (form.rows.length === 0) errors.who = t.equipment.give.needStudent
    else if (form.rows.length > MAX_STUDENTS) errors.who = t.equipment.give.tooManyStudents
    const seen = new Set<string>()
    for (const r of form.rows) {
      const e = countError(r.quantity, 1, QUANTITY_MAX)
      if (e) errors.rows[r.studentId] = e
      if (seen.has(r.studentId)) errors.who = t.errors.byCode.EQUIPMENT_DUPLICATE_STUDENT
      seen.add(r.studentId)
    }
    if (Object.keys(errors.rows).length === 0 && !errors.who) {
      const sum = giveSum(form)
      if (sum > available) errors.sum = t.equipment.give.tooMuch(sum, available)
    }
  } else {
    if (!form.courseId) errors.courseId = t.equipment.give.needCourse
    const e = countError(form.courseQuantity, 1, QUANTITY_MAX)
    if (e) errors.courseQuantity = e
    else if (Number(form.courseQuantity.trim()) > available) errors.courseQuantity = t.equipment.give.tooMuch(Number(form.courseQuantity.trim()), available)
  }

  const given = form.givenOn.trim()
  if (given) {
    if (!DAY.test(given)) errors.givenOn = t.equipment.v.dateInvalid
    else if (given > today) errors.givenOn = t.equipment.give.givenOnFuture
  }
  const expected = form.returnable === true ? form.expectedBackOn.trim() : ''
  if (expected) {
    if (!DAY.test(expected)) errors.expectedBackOn = t.equipment.v.dateInvalid
    else if (expected < (DAY.test(given) ? given : today)) errors.expectedBackOn = t.equipment.give.expectedBeforeGiven
  }
  return errors
}

export function hasGiveErrors(e: GiveErrors): boolean {
  return Object.keys(e.rows).length > 0 || !!(e.returnable || e.who || e.courseId || e.courseQuantity || e.sum || e.givenOn || e.expectedBackOn || e.note)
}

/** The request of a valid form: to the chosen students, or to a whole course. Dates and the note are left out when empty; the expected-back day only for a loan. */
export function toGiveRequest(
  form: GiveForm,
): { kind: 'students'; body: EquipmentGiveRequest } | { kind: 'course'; body: EquipmentGiveCourseRequest } {
  const returnable = form.returnable === true
  const common = {
    returnable,
    ...(form.givenOn.trim() ? { givenOn: form.givenOn.trim() } : {}),
    ...(returnable && form.expectedBackOn.trim() ? { expectedBackOn: form.expectedBackOn.trim() } : {}),
    ...(form.note.trim() ? { note: form.note.trim() } : {}),
  }
  if (form.mode === 'course') {
    return { kind: 'course', body: { courseId: form.courseId, quantity: Number(form.courseQuantity.trim()), ...common } }
  }
  return { kind: 'students', body: { ...common, students: form.rows.map((r) => ({ studentId: r.studentId, quantity: Number(r.quantity.trim()) })) } }
}

// ---- Geri al ----

export interface ReturnForm {
  quantity: string
  /** No default: the person must say what condition it came back in. */
  condition: EquipmentCondition | ''
  returnedOn: string
}
export interface ReturnErrors {
  quantity?: string
  condition?: string
  returnedOn?: string
}

export function validateReturn(form: ReturnForm, outstanding: number, today: string): ReturnErrors {
  const errors: ReturnErrors = {}
  const p = parseCount(form.quantity)
  if (!p.ok) errors.quantity = p.reason === 'empty' ? t.equipment.v.quantityRequired : t.equipment.v.quantityInvalid
  else if (p.value < 1 || p.value > outstanding) errors.quantity = t.equipment.ret.quantityRange(outstanding)
  if (!form.condition) errors.condition = t.equipment.ret.conditionRequired
  const day = form.returnedOn.trim()
  if (day) {
    if (!DAY.test(day)) errors.returnedOn = t.equipment.v.dateInvalid
    else if (day > today) errors.returnedOn = t.equipment.ret.returnedOnFuture
  }
  return errors
}

export function toReturnRequest(form: ReturnForm): EquipmentReturnRequest {
  const day = form.returnedOn.trim()
  return { quantity: Number(form.quantity.trim()), condition: form.condition as EquipmentCondition, ...(day ? { returnedOn: day } : {}) }
}

// ---- addresses ----

export const firstQuery = (v: unknown): string => {
  const s = Array.isArray(v) ? v[0] : v
  return typeof s === 'string' ? s : ''
}

/**
 * The page to go back to after a save, read from the `from` query. Only an address inside the panel counts (it must start with
 * /panel, no other site, no backslash, no spaces, no ".." steps); anything else falls back to `fallback`.
 */
export function safeFromPath(raw: unknown, fallback: string): string {
  const s = firstQuery(raw)
  if (!s || s.length > 300) return fallback
  if (!/^\/panel(?:[/?].*)?$/.test(s)) return fallback
  if (/[\\\s\u0000-\u001f]/.test(s) || s.includes('..') || s.includes('//')) return fallback
  return s
}

/** A pre-filled quantity from the address (Adet artır opened from "Bu malzeme zaten var"): digits only, 1 to 1 000 000, else empty. */
export function quantityFromQuery(raw: unknown): string {
  const s = firstQuery(raw).trim()
  if (!/^\d{1,7}$/.test(s)) return ''
  const n = Number(s)
  return n >= 1 && n <= QUANTITY_MAX ? String(n) : ''
}

/** A pre-filled note from the address, cut to the longest note. */
export function noteFromQuery(raw: unknown): string {
  return firstQuery(raw).slice(0, NOTE_MAX)
}

// ---- the upload file ----

/** Why a file cannot be sent: the wrong type (only .xlsx and .csv) or over 1 MB; null when it may go. The file is never read here. */
export function fileProblem(file: { name: string; size: number }): 'type' | 'size' | null {
  if (!/\.(xlsx|csv)$/i.test(file.name)) return 'type'
  if (file.size > MAX_FILE_BYTES) return 'size'
  return null
}
