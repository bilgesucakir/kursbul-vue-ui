import { ref } from 'vue'
import { ApiError } from '@/api/client'
import { en } from './en'
import { tr } from './tr'
import type { Strings } from './types'

export type Lang = 'tr' | 'en'
export type { Strings }

/** The only thing we keep in localStorage (the cookie policy lists exactly this key). */
const STORAGE_KEY = 'kursbul.lang'

const dictionaries: Record<Lang, Strings> = { tr, en }

function readStored(): Lang {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    if (v === 'tr' || v === 'en') return v
  } catch {
    // storage blocked: Turkish
  }
  return 'tr'
}

/** The active language. Turkish unless the person chose English. */
export const lang = ref<Lang>(readStored())

function applyHtmlLang(l: Lang): void {
  if (typeof document !== 'undefined') document.documentElement.lang = l
}
applyHtmlLang(lang.value)

/** Switches the language, remembers it and sets <html lang>. */
export function setLang(l: Lang): void {
  lang.value = l
  applyHtmlLang(l)
  try {
    localStorage.setItem(STORAGE_KEY, l)
  } catch {
    // storage blocked: the choice lasts until the page reloads
  }
}

/**
 * Active strings. Reading a key inside a template or a computed tracks the language,
 * so everything re-renders when it changes. Do not copy values into module-level constants.
 */
export const t: Strings = new Proxy({} as Strings, {
  get: (_target, key) => dictionaries[lang.value][key as keyof Strings],
})

/** Turns any thrown value into a message in the active language. Never shows server text or input. */
/**
 * A plan limit (API doc 27, details { feature, limit, planCode }): Başlangıç hears which limit and that Profesyonel has more;
 * other plans only that the limit for this is reached (owner 2026-12-23).
 */
export function planLimitMessage(details: Record<string, unknown> | null): string {
  const feature = typeof details?.feature === 'string' ? details.feature : ''
  const limit = typeof details?.limit === 'number' ? details.limit : null
  if (details?.planCode === 'STARTER' && limit !== null) {
    const what = t.planLimit.starter[feature]
    if (what) return what(limit)
  }
  return t.planLimit.other
}

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 0) return t.errors.network
    if (e.code === 'PLAN_LIMIT_REACHED') return planLimitMessage(e.details)
    const byCode = t.errors.byCode[e.code]
    if (byCode) return byCode
    if (e.status === 429) return t.errors.rateLimit
    if (e.status === 503) return t.errors.byCode.SERVER_BUSY!
  }
  return t.errors.generic
}
