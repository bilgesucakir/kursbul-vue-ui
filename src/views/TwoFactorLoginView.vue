<script setup lang="ts">
/**
 * Second step of an admin sign-in (API doc 13 / doc 23 section 9): the 6-digit code from the authenticator app, or a
 * recovery code. The challenge token is held in memory only (src/auth/twoFactor.ts): it never touches storage, the
 * address or a log. It lasts 5 minutes; when it runs out the page says so and points back to sign-in.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AuthFrame from '@/components/AuthFrame.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import { twoFactorErrorMessage } from '@/admin/errors'
import { safeReturnPath } from '@/auth/returnPath'
import { session } from '@/auth/session'
import { twoFactorChallenge } from '@/auth/twoFactor'
import { usePageTitle } from '@/composables/usePageTitle'
import { t } from '@/i18n'

const router = useRouter()
const route = useRoute()
const code = ref('')
const recovery = ref(false)
const error = ref<string | null>(null)
const busy = ref(false)
usePageTitle(() => t.twoFactor.login.title)

// The clock only decides whether the challenge ran out; it is checked again when the form is sent.
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  timer = setInterval(() => (now.value = Date.now()), 1000)
})
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
const expired = computed(() => twoFactorChallenge.state.token === null || now.value >= twoFactorChallenge.state.expiresAt)

const SIX_DIGITS = /^[0-9]{6}$/
const RECOVERY = /^[A-Za-z0-9]{5}-?[A-Za-z0-9]{5}$/

function toggle(): void {
  recovery.value = !recovery.value
  code.value = ''
  error.value = null
}

async function submit(): Promise<void> {
  error.value = null
  if (twoFactorChallenge.isExpired()) {
    now.value = Date.now()
    return
  }
  const value = code.value.trim()
  if (recovery.value ? !RECOVERY.test(value) : !SIX_DIGITS.test(value)) {
    error.value = recovery.value ? t.twoFactor.login.badRecoveryFormat : t.twoFactor.login.badFormat
    return
  }
  busy.value = true
  try {
    await session.verifyTwoFactor(value)
    // Continue like a normal sign-in: the page the person came from (a safe path inside the site), else their own home
    const back = safeReturnPath(route.query.redirect)
    await router.replace(session.isVerified.value ? (back ?? (await session.homePath())) : '/verify-email')
  } catch (e) {
    error.value = twoFactorErrorMessage(e)
    code.value = ''
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthFrame :title="t.twoFactor.login.title" :lead="t.authLead.twoFactor">
    <template v-if="expired">
      <PageMessage kind="error" :message="t.twoFactor.login.expired" />
      <RouterLink to="/login" class="btn block" data-test="back-to-login">{{ t.twoFactor.login.backToLogin }}</RouterLink>
    </template>
    <template v-else>
      <p v-if="!recovery">{{ t.twoFactor.login.intro }}</p>
      <PageMessage kind="error" :message="error" />
      <form novalidate @submit.prevent="submit">
        <label class="field">
          <span>{{ recovery ? t.twoFactor.login.recoveryLabel : t.twoFactor.login.codeLabel }}</span>
          <input
            v-model="code"
            type="text"
            :inputmode="recovery ? 'text' : 'numeric'"
            autocomplete="one-time-code"
            :maxlength="recovery ? 11 : 6"
            :aria-invalid="error ? 'true' : undefined"
            data-test="code"
            required
          />
          <p v-if="recovery" class="hint">{{ t.twoFactor.login.recoveryHint }}</p>
        </label>
        <button class="btn block" type="submit" :disabled="busy" data-test="submit">
          {{ busy ? t.twoFactor.login.working : t.twoFactor.login.submit }}
        </button>
      </form>
      <div class="links">
        <button type="button" class="btn quiet" data-test="toggle" @click="toggle">
          {{ recovery ? t.twoFactor.login.useApp : t.twoFactor.login.useRecovery }}
        </button>
        <RouterLink to="/login">{{ t.twoFactor.login.backToLogin }}</RouterLink>
      </div>
    </template>
  </AuthFrame>
</template>
