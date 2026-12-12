<script setup lang="ts">
/**
 * The address the API sends the browser to after "Apple ile giriş" for the Android app:
 * /auth/apple/android?handoff=<one-time code>&state=<random> (or ?error=cancelled|failed&state=...).
 * Android normally opens the app for this address (an App Link), so this page is only seen when the app is not installed
 * or the link check failed. The one-time code is for the app alone: this page never uses it, never sends it anywhere and
 * never logs it, and it takes the query off the address bar at once. public/_headers adds no-referrer and no-store.
 */
import { onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { t } from '@/i18n'
import { usePageTitle } from '@/composables/usePageTitle'

const route = useRoute()

// Only the error word is read; the handoff and the state are never touched.
const error = typeof route.query.error === 'string' ? route.query.error : null
const message = error === null ? t.appleAndroid.text : error === 'cancelled' ? t.appleAndroid.cancelled : t.appleAndroid.failed

usePageTitle(() => t.appleAndroid.title)

onMounted(() => {
  // Same path, no query, no hash; keep the history state vue-router keeps there.
  window.history.replaceState(window.history.state, '', window.location.pathname)
})
</script>

<template>
  <section class="apple-return">
    <h1>{{ t.appleAndroid.title }}</h1>
    <p data-test="apple-return-message">{{ message }}</p>
  </section>
</template>

<style scoped>
.apple-return { max-width: var(--w-text); padding-block: var(--s6); }
.apple-return p { margin-top: var(--s3); }
</style>
