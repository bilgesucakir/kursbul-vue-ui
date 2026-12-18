import { BREAKPOINT_PHONE } from '@/constants'

/** Lines per page on a wide screen, and on a phone (owner, 2026-12-18: shorter pages on a small screen). The course search API allows at most 20. */
export const LIST_SIZE_WIDE = 20
export const LIST_SIZE_PHONE = 10

export function listSizeFor(phone: boolean): number {
  return phone ? LIST_SIZE_PHONE : LIST_SIZE_WIDE
}

function isPhone(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(`(max-width: ${BREAKPOINT_PHONE}px)`).matches
}

/** How many lines a paged list asks for. Decided once, when the app opens, and kept while it is open: the pager and the page in the address keep working. */
export const LIST_SIZE = listSizeFor(isPhone())
