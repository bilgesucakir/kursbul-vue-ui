/**
 * Quiet panel colours (owner 2026-12-20): the class that gives an element a course type's colour (`tt-*`, see the colour kit at the end of main.css) and
 * a rotating tone for things without a type (a student's initials). Colour is only a small mark (dot, bar, tint); the name is always written next to it.
 */
import type { CourseType } from '@/api/types'

/** `tt-sports`, `tt-art`, ...; blue when the type is not known (yet). */
export function typeTone(type: CourseType | null | undefined): string {
  return type ? `tt-${type.toLowerCase()}` : 'tone-blue'
}

const ROTATION = ['tone-info', 'tone-ok', 'tone-wait', 'tone-bad', 'tone-eq'] as const

/** The same word always gets the same tone (an id or a name), so a person's initials keep their colour between pages. */
export function rotatingTone(key: string): string {
  let sum = 0
  for (const ch of key) sum += ch.charCodeAt(0)
  return ROTATION[sum % ROTATION.length]!
}
