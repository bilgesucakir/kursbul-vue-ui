<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { authApi } from '@/api/auth'
import { loadScript } from '@/auth/loadScript'
import { handleSocialResult, randomNonce, sha256Hex } from '@/auth/social'
import { errorMessage, t } from '@/i18n'

const emit = defineEmits<{ error: [message: string | null] }>()

const APPLE_SCRIPT = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js'
const clientId = import.meta.env.VITE_APPLE_CLIENT_ID ?? ''
const redirectURI = import.meta.env.VITE_APPLE_REDIRECT_URI ?? ''

const router = useRouter()
const onLocalhost = location.hostname === 'localhost'
const configured = clientId !== '' && redirectURI !== ''
const ready = ref(false)
const busy = ref(false)
let rawNonce = ''

const disabled = computed(() => onLocalhost || !configured || !ready.value || busy.value)
const tooltip = computed(() => (onLocalhost ? t.login.appleOnlyTest : undefined))

/**
 * Apple's popup must open straight from the click, so the script is loaded and the nonce
 * prepared beforehand. A fresh nonce is prepared again after every attempt.
 */
async function prepare(): Promise<void> {
  ready.value = false
  rawNonce = randomNonce()
  const nonce = await sha256Hex(rawNonce)
  await loadScript(APPLE_SCRIPT)
  window.AppleID?.auth.init({ clientId, scope: 'name email', redirectURI, usePopup: true, nonce })
  ready.value = Boolean(window.AppleID)
}

onMounted(async () => {
  if (onLocalhost || !configured) return
  try {
    await prepare()
  } catch {
    emit('error', t.errors.generic)
  }
})

async function click(): Promise<void> {
  if (disabled.value || !window.AppleID) return
  emit('error', null)
  busy.value = true
  const usedNonce = rawNonce
  try {
    const res = await window.AppleID.auth.signIn()
    const name = res.user?.name
    const result = await authApi.apple({
      identityToken: res.authorization.id_token,
      rawNonce: usedNonce,
      authorizationCode: res.authorization.code,
      firstName: name?.firstName || undefined,
      lastName: name?.lastName || undefined,
    })
    await handleSocialResult(result, router)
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
  <span class="apple-wrap" :title="tooltip">
    <button type="button" class="btn dark block" :disabled="disabled" :aria-describedby="onLocalhost ? 'apple-note' : undefined" @click="click">
      {{ t.login.apple }}
    </button>
  </span>
  <p v-if="onLocalhost" id="apple-note" class="muted">{{ t.login.appleOnlyTest }}</p>
  <p v-if="!configured && !onLocalhost" class="muted">{{ t.login.appleNotConfigured }}</p>
</template>
