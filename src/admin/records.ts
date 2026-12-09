/**
 * Helpers of the record tabs (Hesaplar, Kurumlar, Kurslar; docs/admin-panel.md 3.3 to 3.5):
 * reading filters from the address, the "only what changed" part of an edit, and the confirm step's state.
 */
import { computed, ref } from 'vue'
import type { AdminAccountStatus, AdminAccountType, AdminAccountView } from '@/api/adminTypes'
import { referenceApi } from '@/api/reference'
import { adminErrorMessage } from './errors'

/** One value of a query parameter (the first when it is repeated); blank is nothing. */
export function oneQuery(v: unknown): string | undefined {
  const s = Array.isArray(v) ? v[0] : v
  return typeof s === 'string' && s.trim() ? s.trim() : undefined
}

/** `?active=true|false` style parameter: true, false, or undefined for anything else. */
export function boolQuery(v: unknown): boolean | undefined {
  const s = oneQuery(v)
  return s === 'true' ? true : s === 'false' ? false : undefined
}

/** A parameter that must be one of the allowed words (anything else is dropped, so a wrong address shows the whole list). */
export function enumQuery<T extends string>(v: unknown, allowed: readonly T[]): T | undefined {
  const s = oneQuery(v)
  return allowed.find((a) => a === s)
}

export const ACCOUNT_TYPES: AdminAccountType[] = ['USER', 'PROVIDER_MANAGER', 'ADMIN']
export const ACCOUNT_STATUSES: AdminAccountStatus[] = ['ACTIVE', 'DISABLED']

/** Only the keys whose value differs (compared as JSON, so lists and objects work). `version` is never a change. */
export function changesOf<T extends object>(before: T, after: T): Partial<T> {
  const out: Record<string, unknown> = {}
  const a = before as Record<string, unknown>
  const b = after as Record<string, unknown>
  for (const key of Object.keys(b)) {
    if (key === 'version') continue
    if (JSON.stringify(a[key] ?? null) !== JSON.stringify(b[key] ?? null)) out[key] = b[key]
  }
  return out as Partial<T>
}

/** `yes` / `no` words are shared (t.admin.yes / no); a date-time is shown with formatDateTime by the view. */
export function fullName(p: { firstName: string; lastName: string }): string {
  return `${p.firstName} ${p.lastName}`.trim()
}

// The lookup page hands the account it just fetched to the account page, so the one view is logged once, not twice.
const handoff = new Map<string, AdminAccountView>()
export function handOffAccount(view: AdminAccountView): void {
  handoff.set(view.account.id, view)
}
export function takeHandedAccount(id: string): AdminAccountView | null {
  const v = handoff.get(id) ?? null
  handoff.delete(id)
  return v
}

/**
 * The state of the confirm step of one page: which action is asked about, whether it is running and what went wrong.
 * `confirm(note, run)` runs the action with the trimmed note; the dialog stays open on a failure and shows it.
 */
export function useActionDialog<K extends string>() {
  const pending = ref<K | null>(null)
  const busy = ref(false)
  const error = ref<string | null>(null)
  const open = computed(() => pending.value !== null)

  function ask(action: K): void {
    error.value = null
    pending.value = action
  }
  function cancel(): void {
    if (!busy.value) pending.value = null
  }
  /** Returns true when the action went through (the dialog is closed then). */
  async function confirm(note: string, run: (action: K, note: string) => Promise<void>): Promise<boolean> {
    const action = pending.value
    if (action === null || busy.value) return false
    busy.value = true
    error.value = null
    try {
      await run(action, note)
      pending.value = null
      return true
    } catch (e) {
      error.value = adminErrorMessage(e)
      return false
    } finally {
      busy.value = false
    }
  }
  return { pending, busy, error, open, ask, cancel, confirm }
}

// A message for the next list page ("Hesap silindi."): set before going back to the list, shown once.
let notice: string | null = null
export function setNotice(text: string): void {
  notice = text
}
export function takeNotice(): string | null {
  const n = notice
  notice = null
  return n
}

/** "Caferağa, Kadıköy, İstanbul" from the three ids (best effort: an unreadable list gives what could be read, else empty). */
export async function placeNames(cityId: number | null, districtId: number | null, neighborhoodId: number | null): Promise<string> {
  const parts: string[] = []
  try {
    if (cityId !== null && districtId !== null && neighborhoodId !== null) {
      const n = (await referenceApi.neighborhoods(districtId)).find((x) => x.id === neighborhoodId)
      if (n) parts.push(n.name)
    }
    if (cityId !== null && districtId !== null) {
      const d = (await referenceApi.districts(cityId)).find((x) => x.id === districtId)
      if (d) parts.push(d.name)
    }
    if (cityId !== null) {
      const c = (await referenceApi.cities()).find((x) => x.id === cityId)
      if (c) parts.push(c.name)
    }
  } catch {
    // the names are a convenience
  }
  return parts.join(', ')
}
