import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'
import { session } from './auth/session'
// Alegreya Sans, self-hosted (DESIGN.md): only latin + latin-ext (Turkish letters), weights 400, 700, 800 (wordmark).
import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/latin-ext-400.css'
import '@fontsource/alegreya-sans/latin-700.css'
import '@fontsource/alegreya-sans/latin-ext-700.css'
import '@fontsource/alegreya-sans/latin-800.css'
import '@fontsource/alegreya-sans/latin-ext-800.css'
import './styles/main.css'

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
