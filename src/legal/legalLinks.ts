/** The addresses of the legal texts, from GET /api/v1/legal/versions. Loaded once; on failure the footer hides the links. */
import { reactive } from 'vue'
import { legalApi } from '@/api/legal'
import type { LegalVersions } from '@/api/types'

const state = reactive({ versions: null as LegalVersions | null })
let started = false

/** Only https addresses are shown as links (a bad value from anywhere must never become a javascript: link). */
export function safeUrl(value: string | undefined): string | null {
  if (!value) return null
  try {
    const u = new URL(value)
    return u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

/**
 * A legal text on our own site (kursbul.app/yasal/... or /en/legal/...) as a path, so the link stays on the site you are using:
 * on localhost or a preview it opens that copy, not the live one. Anything else gives null.
 */
export function sitePath(value: string | undefined): string | null {
  const href = safeUrl(value)
  if (!href) return null
  const u = new URL(href)
  const ours = u.hostname === 'kursbul.app' || u.hostname === 'www.kursbul.app'
  if (!ours || !(u.pathname.startsWith('/yasal/') || u.pathname.startsWith('/en/legal/'))) return null
  return u.pathname + u.hash
}

export const legalLinks = {
  state,
  async load(): Promise<void> {
    if (started) return
    started = true
    try {
      state.versions = await legalApi.versions()
    } catch {
      started = false // try again on the next page that shows the footer
    }
  },
}
