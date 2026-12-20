import type { InjectionKey, Ref } from 'vue'

/**
 * Filter groups shown as tabs (Design 3.0 filters window): a list of the groups at the left, the chosen group's choices at the right.
 * A panel that wants this provides FILTER_TABS; each FilterGroup inside then puts its tab into `target` and shows its body only while chosen.
 */
export interface FilterTabs {
  active: Ref<string | null>
  select: (key: string) => void
  /** The tab list element (null until it is mounted) */
  target: Ref<HTMLElement | null>
}

export const FILTER_TABS: InjectionKey<FilterTabs | null> = Symbol('filterTabs')
