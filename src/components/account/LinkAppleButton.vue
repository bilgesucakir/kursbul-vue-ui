<script setup lang="ts">
/** Apple's popup, but its tokens go to POST /accounts/{id}/identities/apple (link). Only works on APPLE_ALLOWED_HOST. */
import { computed, onMounted, ref } from 'vue'
import { accountApi } from '@/api/auth'
import { loadScript } from '@/auth/loadScript'
import { randomNonce, sha256Hex } from '@/auth/social'
import { session } from '@/auth/session'
import { APPLE_ALLOWED_HOST } from '@/constants'
import { errorMessage, t } from '@/i18n'

const emit = defineEmits<{ linked: []; error: [message: string | null] }>()

const APPLE_SCRIPT = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js'
const clientId = import.meta.env.VITE_APPLE_CLIENT_ID ?? ''
const redirectURI = import.meta.env.VITE_APPLE_REDIRECT_URI ?? ''

const wrongHost = location.hostname !== APPLE_ALLOWED_HOST
const configured = clientId !== '' && redirectURI !== ''
const ready = ref(false)
const busy = ref(false)
let rawNonce = ''

const disabled = computed(() => wrongHost || !configured || !ready.value || busy.value)

/** The popup must open straight from the click, so the script and a fresh nonce are prepared beforehand. */
async function prepare(): Promise<void> {
  ready.value = false
  rawNonce = randomNonce()
  const nonce = await sha256Hex(rawNonce)
  await loadScript(APPLE_SCRIPT)
  window.AppleID?.auth.init({ clientId, scope: 'name email', redirectURI, usePopup: true, nonce })
  ready.value = Boolean(window.AppleID)
}

onMounted(async () => {
  if (wrongHost || !configured) return
  try {
    await prepare()
  } catch {
    emit('error', t.errors.generic)
  }
})

async function click(): Promise<void> {
  const id = session.state.accountId
  if (disabled.value || !window.AppleID || !id) return
  emit('error', null)
  busy.value = true
  const usedNonce = rawNonce
  try {
    const res = await window.AppleID.auth.signIn()
    await accountApi.linkApple(id, {
      identityToken: res.authorization.id_token,
      rawNonce: usedNonce,
      authorizationCode: res.authorization.code,
    })
    emit('linked')
  } catch (e) {
    // Closing the popup is not an error worth showing.
    const closed = typeof e === 'object' && e !== null && 'error' in e
    if (!closed) emit('error', errorMessage(e))
  } finally {
    busy.value = false
    void prepare().catch(() => undefined)
  }
}
</script>

<template>
  <span class="apple-wrap" :title="wrongHost ? t.login.appleOnlyTest : undefined">
    <button type="button" class="btn-apple" :disabled="disabled" :aria-describedby="wrongHost ? 'apple-link-note' : undefined" @click="click"><svg class="apple-logo" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M16.37 12.73c-.02-2.2 1.8-3.27 1.88-3.32-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.87-.76-1.47.02-2.83.86-3.59 2.18-1.53 2.66-.39 6.6 1.1 8.76.73 1.05 1.6 2.24 2.73 2.2 1.1-.05 1.51-.71 2.84-.71 1.32 0 1.7.71 2.86.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.4 1.2-2.46-.03-.01-2.3-.88-2.32-3.52zM14.2 6.27c.6-.73 1.01-1.74.9-2.75-.87.04-1.92.58-2.54 1.31-.56.65-1.05 1.68-.92 2.67.97.08 1.96-.49 2.56-1.23z"/></svg><span>
      {{ t.account.logins.linkApple }}</span>
    </button>
  </span>
  <p v-if="wrongHost" id="apple-link-note" class="muted">{{ t.login.appleOnlyTest }}</p>
  <p v-else-if="!configured" class="muted">{{ t.login.appleNotConfigured }}</p>
</template>
