/**
 * The message after a Malzeme save that has to survive a page change ("Forma: 30 → 50"). Like src/auth/flash.ts it lives in memory
 * only and is taken once; it holds the item name and numbers (never in the address or the browser's storage), and the words are made
 * when it is shown, so they follow the language.
 */
import { reactive } from 'vue'
import { t } from '@/i18n'

export type EquipmentFlash =
  | { kind: 'created'; name: string; quantity: number }
  | { kind: 'increased'; name: string; from: number; to: number }
  | { kind: 'adjusted'; name: string; from: number; to: number }
  | { kind: 'given'; name: string; quantity: number; students: number; returnable: boolean }
  | { kind: 'returned'; name: string; quantity: number }
  | { kind: 'deleted'; name: string }

const state = reactive({ flash: null as EquipmentFlash | null })

export function setEquipmentFlash(flash: EquipmentFlash): void {
  state.flash = flash
}

/** Returns the waiting message and forgets it. */
export function takeEquipmentFlash(): EquipmentFlash | null {
  const flash = state.flash
  state.flash = null
  return flash
}

export function equipmentFlashText(f: EquipmentFlash): string {
  const m = t.equipment.flash
  switch (f.kind) {
    case 'created':
      return m.created(f.name, f.quantity)
    case 'increased':
      return m.increased(f.name, f.from, f.to)
    case 'adjusted':
      return m.adjusted(f.name, f.from, f.to)
    case 'given':
      return m.given(f.name, f.quantity, f.students, f.returnable)
    case 'returned':
      return m.returned(f.name, f.quantity)
    case 'deleted':
      return m.deleted(f.name)
  }
}
