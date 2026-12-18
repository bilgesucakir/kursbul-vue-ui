import { ref } from 'vue'

/**
 * The theme the person chose in Profilim, Görünüm. 'device' follows prefers-color-scheme (the default); 'dark' and 'light' force it.
 * The choice is kept on this device (localStorage key `kursbul.theme`, listed in the cookie policy with `kursbul.lang`) and shown as `data-theme` on <html>,
 * which tokens.css honours next to the media query. public/theme-init.js sets the attribute before the first paint, so nothing flashes.
 */
export type ThemeChoice = 'device' | 'dark' | 'light'
export const THEME_CHOICES: readonly ThemeChoice[] = ['device', 'dark', 'light']

export const THEME_KEY = 'kursbul.theme'

/** The stored value, or 'device' when there is none, it is not one of ours, or the storage is blocked. */
export function readTheme(storage: Pick<Storage, 'getItem'> | null = safeStorage()): ThemeChoice {
  try {
    const v = storage?.getItem(THEME_KEY)
    if (v === 'dark' || v === 'light') return v
  } catch {
    // storage blocked: the device decides
  }
  return 'device'
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

/** Puts the choice on <html>: an attribute for dark and light, none for the device's own setting. */
export function applyTheme(choice: ThemeChoice, root: HTMLElement | null = typeof document === 'undefined' ? null : document.documentElement): void {
  if (!root) return
  if (choice === 'device') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', choice)
}

/** The active choice. */
export const theme = ref<ThemeChoice>(readTheme())
applyTheme(theme.value)

/** Applies the choice at once and remembers it on this device ('device' removes the stored value). */
export function setTheme(choice: ThemeChoice): void {
  theme.value = choice
  applyTheme(choice)
  try {
    const store = safeStorage()
    if (choice === 'device') store?.removeItem(THEME_KEY)
    else store?.setItem(THEME_KEY, choice)
  } catch {
    // storage blocked: the choice lasts until the page reloads
  }
}
