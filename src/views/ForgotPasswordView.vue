<script setup lang="ts">
import { ref } from 'vue'
import { authApi } from '@/api/auth'
import AuthFrame from '@/components/AuthFrame.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import { PASSWORD_MAX, PASSWORD_MIN } from '@/constants'
import { errorMessage, t } from '@/i18n'

const step = ref<'request' | 'confirm' | 'done'>('request')
const email = ref('')
const code = ref('')
const newPassword = ref('')
const error = ref<string | null>(null)
const info = ref<string | null>(null)
const busy = ref(false)

async function request(): Promise<void> {
  error.value = null
  busy.value = true
  try {
    await authApi.requestPasswordReset(email.value.trim())
    // Same message whether or not the account exists.
    info.value = t.forgot.requestDone
    step.value = 'confirm'
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}

async function confirm(): Promise<void> {
  error.value = null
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

    <form v-if="step === 'request'" @submit.prevent="request">
      <label class="field">
        <span>{{ t.common.email }}</span>
        <input v-model="email" type="email" autocomplete="username" required />
      </label>
      <button class="btn block" type="submit" :disabled="busy">{{ t.forgot.requestSubmit }}</button>
      <button class="btn quiet block" type="button" @click="step = 'confirm'">{{ t.forgot.confirmTitle }}</button>
    </form>

    <form v-else-if="step === 'confirm'" @submit.prevent="confirm">
      <label class="field">
        <span>{{ t.common.email }}</span>
        <input v-model="email" type="email" autocomplete="username" required />
      </label>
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
      <label class="field">
        <span>{{ t.forgot.newPassword }}</span>
        <input
          v-model="newPassword"
          type="password"
          autocomplete="new-password"
          :minlength="PASSWORD_MIN"
          :maxlength="PASSWORD_MAX"
          aria-describedby="pw-rule"
          required
        />
        <p id="pw-rule" class="hint">{{ t.register.passwordRule }}</p>
      </label>
      <button class="btn block" type="submit" :disabled="busy">{{ t.forgot.confirmSubmit }}</button>
    </form>

    <PageMessage v-else kind="success" :message="t.forgot.done" />

    <div class="links">
      <RouterLink to="/login">{{ t.common.back }}</RouterLink>
    </div>
  </AuthFrame>
</template>
