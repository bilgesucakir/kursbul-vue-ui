import type { Paged } from './types'

const PAGE = 100
/** A stop for a wrong page count: 2 000 rows, far more than one account has. */
const MAX_PAGES = 20

/** Every row of a list the API only gives in pages, in the API's order. For short lists that the page itself searches and filters. */
export async function allRows<T>(read: (page: number, size: number) => Promise<Pick<Paged<T>, 'items' | 'totalPages'>>): Promise<T[]> {
  const first = await read(0, PAGE)
  const rest = await Promise.all(Array.from({ length: Math.min(first.totalPages, MAX_PAGES) - 1 > 0 ? Math.min(first.totalPages, MAX_PAGES) - 1 : 0 }, (_, i) => read(i + 1, PAGE)))
  return [first, ...rest].flatMap((p) => p.items)
}
