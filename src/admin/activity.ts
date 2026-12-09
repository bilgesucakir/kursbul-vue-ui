/** Helpers of the activity log page (docs/admin-panel.md 3.10): where a target links to, and its details as short text. */
import type { ActivityFilters, ActorKind } from '@/api/adminTypes'

/** Admin pages of the targets that have one (the detail routes are registered in router/index.ts). */
const TARGET_PATHS: Record<string, string> = {
  ACCOUNT: 'accounts',
  PROVIDER: 'providers',
  COURSE: 'courses',
  APPLICATION: 'applications',
  REPORT: 'reports',
  PROMOTION: 'promotions',
}

export function targetPath(type: string | null, id: string | null): string | null {
  if (!type || !id) return null
  const dir = TARGET_PATHS[type.toUpperCase()]
  return dir ? `/admin/${dir}/${encodeURIComponent(id)}` : null
}

/** "key: value, key: value" from the entry's details (ids and fixed words only; the API never puts personal values there). */
export function detailsText(details: Record<string, unknown> | null, max = 90): string {
  if (!details) return ''
  const parts: string[] = []
  for (const [k, v] of Object.entries(details)) {
    if (v === null || v === undefined || v === '') continue
    const value = typeof v === 'object' ? JSON.stringify(v) : String(v)
    parts.push(`${k}: ${value}`)
  }
  const text = parts.join(', ')
  const chars = Array.from(text)
  return chars.length > max ? `${chars.slice(0, max - 1).join('')}…` : text
}

export const ACTOR_KINDS: ActorKind[] = ['MANAGER', 'USER', 'ADMIN', 'SYSTEM']

/** The filter keys the page keeps in the address. */
export const FILTER_KEYS = ['providerId', 'actorAccountId', 'subjectAccountId', 'targetType', 'targetId', 'action', 'actorKind', 'from', 'to'] as const

function one(v: unknown): string | undefined {
  const s = Array.isArray(v) ? v[0] : v
  return typeof s === 'string' && s.trim() ? s.trim() : undefined
}

/** The filters read from an address query; only known keys, an unknown actor kind is dropped. */
export function filtersFromQuery(query: Record<string, unknown>): ActivityFilters {
  const f: ActivityFilters = {}
  for (const k of FILTER_KEYS) {
    const v = one(query[k])
    if (v === undefined) continue
    if (k === 'actorKind') {
      if ((ACTOR_KINDS as string[]).includes(v)) f.actorKind = v as ActorKind
    } else if (k === 'from' || k === 'to') {
      if (/^\d{4}-\d{2}-\d{2}$/.test(v)) f[k] = v
    } else {
      f[k] = v
    }
  }
  return f
}
