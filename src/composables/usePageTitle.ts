import { onBeforeUnmount, watchEffect } from 'vue'
import { t } from '@/i18n'

/**
 * Sets the browser tab title to "<page> · Kursbul" (the pattern of the legal pages) while the page is open, and back to
 * "Kursbul" when it closes. A null or empty title means just "Kursbul". The title is plain text.
 */
export function usePageTitle(title: () => string | null | undefined): void {
  watchEffect(() => {
    const page = title()
    document.title = page ? `${page} · ${t.appName}` : t.appName
  })
  onBeforeUnmount(() => {
    document.title = t.appName
  })
}
