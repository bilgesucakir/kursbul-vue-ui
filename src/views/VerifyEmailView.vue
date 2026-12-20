<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { accountApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import AuthFrame from '@/components/AuthFrame.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import { session } from '@/auth/session'
import { RESEND_COOLDOWN_SECONDS } from '@/constants'
import { errorMessage, t } from '@/i18n'

const router = useRouter()
const code = ref('')
const error = ref<string | null>(null)
const info = ref<string | null>(null)
const busy = ref(false)
const countdown = ref(RESEND_COOLDOWN_SECONDS)
let timer: number | undefined

function startCountdown(seconds: number): void {
  countdown.value = seconds
  window.clearInterval(timer)
  timer = window.setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0) window.clearInterval(timer)
  }, 1000)
}

// A code was just sent at sign-up / login, so the cooldown starts right away.
onMounted(() => startCountdown(RESEND_COOLDOWN_SECONDS))
onBeforeUnmount(() => window.clearInterval(timer))

function accountId(): string {
  return session.state.accountId ?? ''
}

async function confirm(): Promise<void> {
  error.value = null
  info.value = null
  busy.value = true
  try {
    await accountApi.confirmEmail(accountId(), code.value.trim())
    session.markVerified()
    await router.replace(await session.homePath())
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}

async function resend(): Promise<void> {
  error.value = null
  info.value = null
  try {
    await accountApi.resendEmailCode(accountId())
    info.value = t.verify.resent
    startCountdown(RESEND_COOLDOWN_SECONDS)
  } catch (e) {
    error.value = errorMessage(e)
    if (e instanceof ApiError && e.code === 'CODE_COOLDOWN') startCountdown(e.retryAfter ?? RESEND_COOLDOWN_SECONDS)
  }
}

async function logout(): Promise<void> {
  await session.logout()
  await router.replace('/')
}
</script>

<template>
  <AuthFrame :title="t.verify.title" :lead="t.authLead.verify">
    <p>{{ t.verify.intro }}</p>
    <PageMessage kind="error" :message="error" />
    <PageMessage kind="success" :message="info" />
    <form @submit.prevent="confirm">
      <label class="field">
        <span>{{ t.common.code }}</span>
        <input
          v-model="code"
          class="code-input"
          type="text"
          inputmode="numeric"
          autocomplete="one-time-code"
          pattern="[0-9]{6}"
          maxlength="6"
          required
        />
      </label>
      <button class="btn block" type="submit" :disabled="busy || code.trim().length !== 6">{{ t.verify.submit }}</button>
    </form>
    <button class="btn secondary block" type="button" :disabled="countdown > 0" @click="resend">
      {{ countdown > 0 ? t.verify.resendIn(countdown) : t.verify.resend }}
    </button>
    <button class="btn quiet block" type="button" @click="logout">{{ t.verify.logout }}</button>
  </AuthFrame>
</template>
