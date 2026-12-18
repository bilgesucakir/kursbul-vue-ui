import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'
import { session } from './auth/session'
// Figtree, self-hosted (DESIGN.md): the variable font, latin + latin-ext (Turkish letters), normal style only.
import '@fontsource-variable/figtree'
import './styles/main.css'
// Applies the theme chosen in Profilim (public/theme-init.js already did it before the first paint)
import './theme'

async function start() {
  // If a refresh token survived in sessionStorage (page reload), get a new access token first
  // so the router guard knows whether we are logged in.
  await session.restore()
  const app = createApp(App).use(router)
  // Wait for the first route, so the right layout is drawn from the start.
  await router.isReady()
  app.mount('#app')
}

void start()
