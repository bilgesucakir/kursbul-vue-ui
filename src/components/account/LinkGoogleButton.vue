<script setup lang="ts">
/** Google's own button, but its ID token goes to POST /accounts/{id}/identities/google (link) instead of signing in. */
import { onMounted, ref } from 'vue'
import { accountApi } from '@/api/auth'
import { loadScript } from '@/auth/loadScript'
import { session } from '@/auth/session'
import { errorMessage, t } from '@/i18n'

const emit = defineEmits<{ linked: []; error: [message: string | null] }>()

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''
const holder = ref<HTMLElement | null>(null)
const configured = clientId !== ''

async function onCredential(response: GoogleCredentialResponse): Promise<void> {
  const id = session.state.accountId
  if (!id) return
  emit('error', null)
  try {
    await accountApi.linkGoogle(id, response.credential)
    emit('linked')
  } catch (e) {
    emit('error', errorMessage(e))
  }
}

onMounted(async () => {
  if (!configured || !holder.value) return
  try {
    await loadScript('https://accounts.google.com/gsi/client')
    const gid = window.google?.accounts.id
    if (!gid) throw new Error('google missing')
    gid.initialize({ client_id: clientId, callback: (r) => void onCredential(r) })
    gid.renderButton(holder.value, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', width: Math.round(Math.min(400, Math.max(200, holder.value.clientWidth))) })
  } catch {
    emit('error', t.errors.generic)
  }
})
</script>

<template>
  <div v-if="configured" ref="holder" class="social-google" :aria-label="t.account.logins.linkGoogle"></div>
  <p v-else class="muted">{{ t.login.googleNotConfigured }}</p>
</template>
