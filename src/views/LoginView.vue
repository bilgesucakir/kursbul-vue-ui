<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AuthFrame from '@/components/AuthFrame.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import SocialButtons from '@/components/SocialButtons.vue'
import { flashText, takeFlash } from '@/auth/flash'
import { safeReturnPath } from '@/auth/returnPath'
import { twoFactorLocation } from '@/auth/twoFactor'
import { session } from '@/auth/session'
import { errorMessage, t } from '@/i18n'

const router = useRouter()
const route = useRoute()
const email = ref('')
const password = ref('')
const error = ref<string | null>(null)
// After a password change or "sign out everywhere" the person lands here once with a message.
const flashKey = takeFlash()
const info = flashKey ? flashText(flashKey) : null
const busy = ref(false)

async function submit(): Promise<void> {
  error.value = null
  busy.value = true
  try {
    const answer = await session.login(email.value.trim(), password.value)
    // Back to the page the person came from (a safe path inside the site), else their own home
    const back = safeReturnPath(route.query.redirect)
    if (answer === 'TWO_FACTOR') {
      await router.replace(twoFactorLocation(back))
      return
    }
    await router.replace(session.isVerified.value ? (back ?? (await session.homePath())) : '/verify-email')
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthFrame :title="t.login.title">
    <PageMessage kind="info" :message="info" />
    <PageMessage kind="error" :message="error" />
    <form @submit.prevent="submit">
      <label class="field">
        <span>{{ t.common.email }}</span>
        <input v-model="email" type="email" autocomplete="username" required />
      </label>
      <label class="field">
        <span>{{ t.common.password }}</span>
        <input v-model="password" type="password" autocomplete="current-password" required />
      </label>
      <button class="btn block" type="submit" :disabled="busy">{{ t.login.submit }}</button>
    </form>
    <SocialButtons />
    <div class="links">
      <RouterLink to="/forgot-password">{{ t.login.forgot }}</RouterLink>
      <span>{{ t.login.noAccount }} <RouterLink to="/register">{{ t.login.register }}</RouterLink></span>
    </div>
  </AuthFrame>
</template>
