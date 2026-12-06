import type { tr } from './tr'

/** Turns the literal Turkish object into a plain shape: same keys, strings and functions, no literal values. */
type Widen<T> = T extends string
  ? string
  : T extends (...args: infer A) => string
    ? (...args: A) => string
    : T extends readonly string[]
      ? readonly string[]
      : T extends object
        ? { -readonly [K in keyof T]: Widen<T[K]> }
        : T

/** The shape every language file must have. A missing key in en.ts is a type error. */
export type Strings = Widen<typeof tr>
