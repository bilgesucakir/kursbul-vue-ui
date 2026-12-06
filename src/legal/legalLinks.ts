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
