import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'
import { session } from './auth/session'
// Figtree, self-hosted (DESIGN.md): the variable font, latin + latin-ext (Turkish letters), normal style only.
import '@fontsource-variable/figtree'
import './styles/main.css'
// Applies the theme chosen in Profilim (public/theme-init.js already did it before the first paint)
import './theme'

/** Resolves when the bold and regular Figtree are ready, or after `ms` (a slow or blocked font never holds the page back). */
function fontsReady(ms = 1000): Promise<unknown> {
  if (typeof document === 'undefined' || !document.fonts?.load) return Promise.resolve()
  const load = Promise.all([document.fonts.load('400 1em "Figtree Variable"'), document.fonts.load('900 1em "Figtree Variable"')]).catch(() => undefined)
  return Promise.race([load, new Promise((r) => setTimeout(r, ms))])
}

async function start() {
  // If a refresh token survived in sessionStorage (page reload), get a new access token first
  // so the router guard knows whether we are logged in.
  await session.restore()
  const app = createApp(App).use(router)
  // Wait for the first route, so the right layout is drawn from the start.
  await router.isReady()
  // Mount only once Figtree is loaded (at most 1 s), so the text is not drawn in a fallback font first and then jumps
  await fontsReady()
  app.mount('#app')
}

void start()
