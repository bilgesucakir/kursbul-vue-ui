<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { authApi } from '@/api/auth'
import { loadScript } from '@/auth/loadScript'
import { handleSocialResult } from '@/auth/social'
import { errorMessage, t } from '@/i18n'

const emit = defineEmits<{ error: [message: string | null] }>()

const router = useRouter()
const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''
const holder = ref<HTMLElement | null>(null)
const configured = clientId !== ''

async function onCredential(response: GoogleCredentialResponse): Promise<void> {
  emit('error', null)
  try {
    await handleSocialResult(await authApi.google(response.credential), router)
  } catch (e) {
    emit('error', errorMessage(e))
  }
}

onMounted(async () => {
  if (!configured || !holder.value) return
  try {
    // The script is loaded only on pages that show this button.
    await loadScript('https://accounts.google.com/gsi/client')
    const id = window.google?.accounts.id
    if (!id) throw new Error('google missing')
    id.initialize({ client_id: clientId, callback: (r) => void onCredential(r) })
    // Google draws the button at a fixed width (200–400px): match the column so it lines up with the other controls.
    const width = Math.round(Math.min(400, Math.max(200, holder.value.clientWidth)))
    id.renderButton(holder.value, { type: 'standard', theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', width })
  } catch {
    emit('error', t.errors.generic)
  }
})
</script>

<template>
  <div v-if="configured" ref="holder" class="social-google" :aria-label="t.login.google"></div>
  <p v-else class="muted">{{ t.login.googleNotConfigured }}</p>
</template>
