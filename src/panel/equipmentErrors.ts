/**
 * Words for the errors of the Malzeme screens. Every code has one text for the whole app (src/i18n); three carry numbers or data in the
 * error body (`details`, API doc 34 section 8) and are read here: EQUIPMENT_NOT_AVAILABLE (how many are in storage),
 * EQUIPMENT_ALREADY_EXISTS (the item that exists) and EQUIPMENT_STOCK_CHANGED (a fresh check answer of the upload).
 */
import { ApiError } from '@/api/client'
import type { EquipmentImportCheck } from '@/api/types'
import { errorMessage, t } from '@/i18n'

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0

export function equipmentErrorMessage(e: unknown): string {
  if (e instanceof ApiError && e.code === 'EQUIPMENT_NOT_AVAILABLE') {
    const available = e.details?.availableQuantity
    const requested = e.details?.requestedQuantity
    if (isCount(available) && isCount(requested)) return t.equipment.give.notAvailable(available, requested)
  }
  return errorMessage(e)
}

/** The item a 409 EQUIPMENT_ALREADY_EXISTS names (`details.existing`), or null. */
export function existingFromError(e: unknown): { id: string; name: string; totalQuantity: number } | null {
  if (!(e instanceof ApiError) || e.code !== 'EQUIPMENT_ALREADY_EXISTS') return null
  const x = e.details?.existing
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  if (typeof o.id !== 'string' || typeof o.name !== 'string' || !isCount(o.totalQuantity)) return null
  return { id: o.id, name: o.name, totalQuantity: o.totalQuantity }
}

/** The fresh check answer of a 409 EQUIPMENT_STOCK_CHANGED (`details.check`), or null when it is missing or not the right shape. */
export function checkFromError(e: unknown): EquipmentImportCheck | null {
  if (!(e instanceof ApiError) || e.code !== 'EQUIPMENT_STOCK_CHANGED') return null
  const c = e.details?.check
  if (!c || typeof c !== 'object') return null
  const o = c as Record<string, unknown>
  if (typeof o.checkToken !== 'string' || !Array.isArray(o.rows) || !o.summary || typeof o.summary !== 'object') return null
  return c as EquipmentImportCheck
}
