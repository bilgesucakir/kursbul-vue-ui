/**
 * The data behind the "Filter group" and "Active filter" patterns for filters that are one select each and live in the address (admin lists, Aidat, ...).
 * A page lists its fields once (`FilterField[]`); FilterFields.vue draws the groups, ActiveChips.vue the chips, and these helpers build the chips and
 * clear the address. Pure functions, so they are tested without a page.
 */
import type { LocationQuery, RouteLocationRaw } from 'vue-router'
import type { FilterOption } from '@/components/ui/FilterSelect.vue'
import type { FilterChip } from '@/components/ui/ActiveChips.vue'

export interface FilterField {
  /** The key in the address (`?status=...`); also the chip's key. */
  key: string
  id: string
  name: string
  /** '' = not set. */
  value: string
  options: FilterOption[]
  /** The page's own setter: it writes the address / reloads. */
  set: (value: string) => void
  /** The text of the first ("all") option; the component's default when missing. */
  allLabel?: string
  /** Every option says the name of the filter too, for answers like "Evet" (ListTools). */
  named?: boolean
  /** Which list is shown, not a narrowing: no "all" option, never cleared (ListTools). */
  view?: boolean
  /** data-test of the select. */
  test?: string
}

/** One chip per set field ("Durum: Yayında"), the search text first when there is one. */
export function fieldChips(fields: FilterField[], q?: string): FilterChip[] {
  const out: FilterChip[] = []
  if (q) out.push({ key: 'q', label: q })
  for (const f of fields) {
    if (!f.value) continue
    const label = f.options.find((o) => o.value === f.value)?.label ?? f.value
    out.push({ key: f.key, label: `${f.name}: ${label}` })
  }
  return out
}

/** The text of a date-range chip: "1 Kas – 30 Kas", "1 Kas –" (only a start) or "– 30 Kas" (only an end); '' when there is no range. */
export function rangeChipLabel(from: string, to: string, day: (iso: string) => string): string {
  if (!from && !to) return ''
  return `${from ? day(from) : ''} – ${to ? day(to) : ''}`.trim()
}

/** The same address without these keys (and without the page number). */
export function queryWithout(query: LocationQuery, keys: string[]): LocationQuery {
  const next = { ...query }
  for (const k of [...keys, 'page']) delete next[k]
  return next
}

export function clearTarget(path: string, query: LocationQuery, keys: string[]): RouteLocationRaw {
  return { path, query: queryWithout(query, keys) }
}
