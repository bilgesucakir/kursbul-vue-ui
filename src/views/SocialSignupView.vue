<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import { authApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import type { AccountType } from '@/api/types'
import AccountTypeSelect from '@/components/AccountTypeSelect.vue'
import BirthDateSelect from '@/components/BirthDateSelect.vue'
import ConsentCheckboxes from '@/components/ConsentCheckboxes.vue'
import AuthFrame from '@/components/AuthFrame.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import { clearPendingSignup, pendingSignup } from '@/auth/pendingSignup'
import { session } from '@/auth/session'
import { PRIVACY_VERSION, TERMS_VERSION } from '@/constants'
import { errorMessage, t } from '@/i18n'
import { checkBirthDate, checkName, normalizeName } from '@/validation'

const router = useRouter()
const email = pendingSignup.email // shown only; the API takes the email from the signup token
const firstName = ref(pendingSignup.firstName)
const lastName = ref(pendingSignup.lastName)
const birthDate = ref('')
const accountType = ref<AccountType>('USER')
const terms = ref(false)
const privacy = ref(false)
const error = ref<string | null>(null)
const busy = ref(false)
const errs = ref<Record<string, string | null>>({})

let finished = false
onBeforeUnmount(() => {
  if (!finished) clearPendingSignup()
})

async function submit(): Promise<void> {
  const token = pendingSignup.signupToken
  if (!token) {
    await router.replace('/login')
    return
  }
  error.value = null
  // The button is disabled until both boxes are ticked; this guards Enter and other ways to submit.
  if (!terms.value || !privacy.value) {
    error.value = t.validation.consentRequired
    return
  }
  errs.value = {
    firstName: checkName(firstName.value),
    lastName: checkName(lastName.value),
    birthDate: checkBirthDate(birthDate.value),
  }
  if (!Object.values(errs.value).every((e) => e === null)) {
    error.value = t.validation.fixFields
    return
  }
  busy.value = true
  try {
    const r = await authApi.socialComplete({
      signupToken: token,
      birthDate: birthDate.value,
      accountType: accountType.value,
      acceptedTermsVersion: TERMS_VERSION,
      acceptedPrivacyVersion: PRIVACY_VERSION,
      firstName: normalizeName(firstName.value),
      lastName: normalizeName(lastName.value),
    })
    if (r.result !== 'SESSION') throw new Error('unexpected result')
    finished = true
    clearPendingSignup()
    session.start(r)
    await router.replace(r.emailVerified ? await session.homePath() : '/verify-email')
  } catch (e) {
    error.value = errorMessage(e)
    if (e instanceof ApiError && e.code === 'INVALID_SIGNUP_TOKEN') clearPendingSignup()
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthFrame :title="t.social.title" :lead="t.authLead.social" :for-provider="accountType === 'PROVIDER_MANAGER'">
    <PageMessage kind="error" :message="error" />
    <form novalidate @submit.prevent="submit">
      <p class="muted email-line">{{ email }}</p>
      <div class="names">
        <label class="field">
          <span>{{ t.common.firstName }}</span>
          <input v-model="firstName" type="text" autocomplete="given-name" maxlength="100" required
            :aria-invalid="!!errs.firstName || undefined" aria-errormessage="err-first" />
          <p v-if="errs.firstName" id="err-first" class="hint field-error">{{ errs.firstName }}</p>
        </label>
        <label class="field">
          <span>{{ t.common.lastName }}</span>
          <input v-model="lastName" type="text" autocomplete="family-name" maxlength="100" required
            :aria-invalid="!!errs.lastName || undefined" aria-errormessage="err-last" />
          <p v-if="errs.lastName" id="err-last" class="hint field-error">{{ errs.lastName }}</p>
        </label>
      </div>
      <BirthDateSelect v-model="birthDate" described-by="age-rule">
        <p v-if="errs.birthDate && errs.birthDate !== t.register.adultNote" class="hint field-error">{{ errs.birthDate }}</p>
        <p id="age-rule" class="hint" :class="{ 'field-error': errs.birthDate === t.register.adultNote }">{{ t.register.adultNote }}</p>
      </BirthDateSelect>
      <AccountTypeSelect v-model="accountType" />
      <ConsentCheckboxes v-model:terms="terms" v-model:privacy="privacy" />
      <button class="btn block" type="submit" :disabled="busy || !terms || !privacy">{{ t.social.submit }}</button>
    </form>
    <div class="links">
      <RouterLink to="/login">{{ t.common.back }}</RouterLink>
    </div>
  </AuthFrame>
</template>

<style scoped>
.names { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 var(--s3); }
@media (max-width: 599px) { .names { grid-template-columns: minmax(0, 1fr); } }
.email-line { margin: 0 0 var(--s4); overflow-wrap: anywhere; }
</style>
