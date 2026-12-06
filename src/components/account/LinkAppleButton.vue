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
    <button type="button" class="btn dark block" :disabled="disabled" :aria-describedby="wrongHost ? 'apple-link-note' : undefined" @click="click">
      {{ t.account.logins.linkApple }}
    </button>
  </span>
  <p v-if="wrongHost" id="apple-link-note" class="muted">{{ t.login.appleOnlyTest }}</p>
  <p v-else-if="!configured" class="muted">{{ t.login.appleNotConfigured }}</p>
</template>
