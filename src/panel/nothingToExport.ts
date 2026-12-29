import { ref, watch } from 'vue'

/**
 * True when there is surely nothing to download, so the Excel button is off (owner 2026-12-29). For a page whose own list cannot tell; a failed read
 * leaves the button on. `ask` answers whether there is any data, or null while the page has no kurum yet; it is asked again when an id it reads changes.
 */
export function useNothingToExport(ids: () => unknown[], ask: () => Promise<boolean>) {
  const nothing = ref(false)
  let token = 0
  async function check(): Promise<void> {
    const mine = ++token
    if (ids().some((x) => !x)) return
    let any = true
    try {
      any = await ask()
    } catch {
      // unknown: the button stays on
    }
    if (mine === token) nothing.value = !any
  }
  watch(() => ids().join(), () => void check(), { immediate: true })
  return { nothing, check }
}
