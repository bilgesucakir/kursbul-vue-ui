import type { LocationQuery } from 'vue-router'

/** The first value of an address parameter, or undefined. */
export function one(v: unknown): string | undefined {
  const s = Array.isArray(v) ? v[0] : v
  return typeof s === 'string' && s !== '' ? s : undefined
}

/** The parameter when it is one of the allowed words, else undefined. */
export function oneOf<T extends string>(v: unknown, allowed: readonly T[]): T | undefined {
  const s = one(v)
  return allowed.find((a) => a === s)
}

/** A day written as yyyy-mm-dd, else undefined. */
export function oneDay(v: unknown): string | undefined {
  const s = one(v)
  return s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined
}

/** A plain id (letters, digits, hyphen) so nothing odd goes to the API from the address. */
export function oneId(v: unknown): string | undefined {
  const s = one(v)
  return s && /^[A-Za-z0-9-]{1,64}$/.test(s) ? s : undefined
}

/** The address query with one parameter set (or removed when empty) and the page reset. */
export function withParam(query: LocationQuery, key: string, value: string | undefined): LocationQuery {
  const next: LocationQuery = { ...query }
  if (value) next[key] = value
  else delete next[key]
  delete next.page
  return next
}
