/**
 * One line of the history of an item in words (API doc 34 section 2). A loan says who got how many and whether it comes back, and what
 * came back; an adjustment says the reason, the signed change and the total after it. No dot separators: the date and the person who
 * recorded it are separate cells of the table.
 */
import type { EquipmentHistoryEntry } from '@/api/types'
import { formatDate, formatDay } from '@/format'
import { t } from '@/i18n'
import { studentFullName } from './equipmentForm'

export interface HistoryLine {
  /** The day it happened, in words. */
  date: string
  /** What happened, as a sentence. */
  text: string
  /** The person who recorded it; empty when the account is gone. */
  by: string
}

export function describeHistory(e: EquipmentHistoryEntry): HistoryLine {
  const h = t.equipment.history
  const by = e.byName ?? ''
  if (e.type === 'ADJUSTMENT') {
    const reason = (e.reason && t.equipment.reasons[e.reason]) || e.reason || ''
    const day = e.adjustedOn ? formatDay(e.adjustedOn) : formatDate(e.at)
    return { date: day, text: h.adjustment(reason, h.sign(e.delta ?? 0), e.totalAfter ?? 0), by }
  }
  const student = studentFullName(e.firstName, e.lastName) || t.equipment.unnamedStudent
  const returnable = e.returnable === true
  let text = h.given(student, e.quantity ?? 0, returnable)
  const returned = e.returnedQuantity ?? 0
  if (returnable && returned > 0) text += `. ${h.returned(returned, e.damagedQuantity ?? 0, e.lostQuantity ?? 0)}`
  const day = e.givenOn ? formatDay(e.givenOn) : formatDate(e.at)
  return { date: day, text, by }
}
