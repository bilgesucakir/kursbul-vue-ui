<script setup lang="ts">
import { ref } from 'vue'
import { authApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import AuthFrame from '@/components/AuthFrame.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import { useCooldown } from '@/composables/useCooldown'
import { PASSWORD_MAX, PASSWORD_MIN, RESEND_COOLDOWN_SECONDS } from '@/constants'
import { errorMessage, t } from '@/i18n'
import { checkEmail, checkNewPassword } from '@/validation'

const step = ref<'request' | 'confirm' | 'done'>('request')
const email = ref('')
const code = ref('')
const newPassword = ref('')
const error = ref<string | null>(null)
const info = ref<string | null>(null)
const busy = ref(false)
const errs = ref<{ email?: string | null; code?: string | null; password?: string | null }>({})
const { seconds: wait, start: startWait } = useCooldown()

async function request(): Promise<void> {
  error.value = null
  errs.value = { email: checkEmail(email.value) }
  if (errs.value.email) return
  busy.value = true
  try {
    await authApi.requestPasswordReset(email.value.trim())
    // Same message whether or not the account exists.
    info.value = t.forgot.requestDone
    step.value = 'confirm'
    startWait(RESEND_COOLDOWN_SECONDS)
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}

/** "Kodu tekrar gönder" on the second step: the same request with the address in the form. */
async function resend(): Promise<void> {
  error.value = null
  info.value = null
  errs.value = { email: checkEmail(email.value) }
  if (errs.value.email || busy.value) return
  busy.value = true
  try {
    await authApi.requestPasswordReset(email.value.trim())
    info.value = t.forgot.resent
    startWait(RESEND_COOLDOWN_SECONDS)
  } catch (e) {
    error.value = errorMessage(e)
    if (e instanceof ApiError && e.code === 'CODE_COOLDOWN') startWait(e.retryAfter ?? RESEND_COOLDOWN_SECONDS)
  } finally {
    busy.value = false
  }
}

async function confirm(): Promise<void> {
  error.value = null
  errs.value = {
    email: checkEmail(email.value),
    code: /^\d{6}$/.test(code.value.trim()) ? null : t.validation.sixDigitCode,
    password: checkNewPassword(newPassword.value),
  }
  if (errs.value.email || errs.value.code || errs.value.password) return
  busy.value = true
  try {
    await authApi.confirmPasswordReset(email.value.trim(), code.value.trim(), newPassword.value)
    info.value = null
    step.value = 'done'
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthFrame :title="step === 'request' ? t.forgot.title : t.forgot.confirmTitle" :lead="step === 'request' ? t.authLead.forgot : t.authLead.forgotConfirm">
    <PageMessage kind="error" :message="error" />
    <PageMessage kind="success" :message="info" />

    <form v-if="step === 'request'" novalidate @submit.prevent="request">
      <label class="field">
        <span>{{ t.common.email }}</span>
        <input v-model="email" type="email" autocomplete="username" maxlength="254" required
          :aria-invalid="!!errs.email || undefined" aria-errormessage="err-email" />
        <p v-if="errs.email" id="err-email" class="hint field-error">{{ errs.email }}</p>
      </label>
      <button class="btn block" type="submit" :disabled="busy">{{ t.forgot.requestSubmit }}</button>
      <button class="btn quiet block" type="button" @click="step = 'confirm'">{{ t.forgot.confirmTitle }}</button>
    </form>

    <form v-else-if="step === 'confirm'" novalidate @submit.prevent="confirm">
      <label class="field">
        <span>{{ t.common.email }}</span>
        <input v-model="email" type="email" autocomplete="username" maxlength="254" required
          :aria-invalid="!!errs.email || undefined" aria-errormessage="err-email" />
        <p v-if="errs.email" id="err-email" class="hint field-error">{{ errs.email }}</p>
      </label>
      <label class="field">
        <span>{{ t.common.code }}</span>
        <input
          v-model="code"
          class="code-input"
          type="text"
          inputmode="numeric"
          autocomplete="one-time-code"
          maxlength="6"
          required
          :aria-invalid="!!errs.code || undefined"
          aria-errormessage="err-code"
        />
        <p v-if="errs.code" id="err-code" class="hint field-error">{{ errs.code }}</p>
      </label>
      <label class="field">
        <span>{{ t.forgot.newPassword }}</span>
        <input
          v-model="newPassword"
          type="password"
          autocomplete="new-password"
          :minlength="PASSWORD_MIN"
          :maxlength="PASSWORD_MAX"
          aria-describedby="pw-rule"
          :aria-invalid="!!errs.password || undefined"
          required
        />
        <p id="pw-rule" class="hint" :class="{ 'field-error': errs.password }">{{ t.register.passwordRule }}</p>
      </label>
      <button class="btn block" type="submit" :disabled="busy">{{ t.forgot.confirmSubmit }}</button>
      <button class="btn secondary block" type="button" :disabled="busy || wait > 0" data-test="resend" @click="resend">{{ wait > 0 ? t.forgot.resendIn(wait) : t.forgot.resend }}</button>
    </form>

    <PageMessage v-else kind="success" :message="t.forgot.done" />

    <div class="links">
      <RouterLink to="/login">{{ t.common.back }}</RouterLink>
    </div>
  </AuthFrame>
</template>
