<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { authApi } from '@/api/auth'
import type { AccountType } from '@/api/types'
import AccountTypeSelect from '@/components/AccountTypeSelect.vue'
import BirthDateSelect from '@/components/BirthDateSelect.vue'
import ConsentCheckboxes from '@/components/ConsentCheckboxes.vue'
import AuthFrame from '@/components/AuthFrame.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import { session } from '@/auth/session'
import { PASSWORD_MAX, PASSWORD_MIN, PRIVACY_VERSION, TERMS_VERSION } from '@/constants'
import { errorMessage, t } from '@/i18n'
import { checkBirthDate, checkEmail, checkName, checkNewPassword, normalizeName } from '@/validation'

const router = useRouter()
const email = ref('')
const password = ref('')
const firstName = ref('')
const lastName = ref('')
const birthDate = ref('')
// "Kurum hesabı aç" on /kurumlar-icin opens this page with the kurum account chosen; it can still be changed
const accountType = ref<AccountType>(useRoute().query.account === 'provider' ? 'PROVIDER_MANAGER' : 'USER')
const terms = ref(false)
const privacy = ref(false)
const error = ref<string | null>(null)
const busy = ref(false)
const errs = ref<Record<string, string | null>>({})

/** Same rules as the API; messages appear under each field. */
function validate(): boolean {
  errs.value = {
    firstName: checkName(firstName.value),
    lastName: checkName(lastName.value),
    email: checkEmail(email.value),
    password: checkNewPassword(password.value),
    birthDate: checkBirthDate(birthDate.value),
  }
  return Object.values(errs.value).every((e) => e === null)
}

async function submit(): Promise<void> {
  error.value = null
  // The button is disabled until both boxes are ticked; this guards Enter and other ways to submit.
  if (!terms.value || !privacy.value) {
    error.value = t.validation.consentRequired
    return
  }
  if (!validate()) {
    error.value = t.validation.fixFields
    return
  }
  busy.value = true
  const mail = email.value.trim()
  try {
    // 202 always: the API does not say whether the email already existed.
    await authApi.register({
      email: mail,
      password: password.value,
      firstName: normalizeName(firstName.value),
      lastName: normalizeName(lastName.value),
      birthDate: birthDate.value,
      accountType: accountType.value,
      acceptedTermsVersion: TERMS_VERSION,
      acceptedPrivacyVersion: PRIVACY_VERSION,
    })
  } catch (e) {
    error.value = errorMessage(e)
    busy.value = false
    return
  }
  try {
    if ((await session.login(mail, password.value)) === 'TWO_FACTOR') {
      await router.replace('/login/two-factor')
      return
    }
    await router.replace(session.isVerified.value ? await session.homePath() : '/verify-email')
  } catch {
    error.value = t.register.loginAfterFailed
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthFrame :title="t.register.title" :for-provider="accountType === 'PROVIDER_MANAGER'">
    <PageMessage kind="error" :message="error" />
    <form novalidate @submit.prevent="submit">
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
      <label class="field">
        <span>{{ t.common.email }}</span>
        <input v-model="email" type="email" autocomplete="email" maxlength="254" required
          :aria-invalid="!!errs.email || undefined" aria-errormessage="err-email" />
        <p v-if="errs.email" id="err-email" class="hint field-error">{{ errs.email }}</p>
      </label>
      <label class="field">
        <span>{{ t.common.password }}</span>
        <input
          v-model="password"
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
      <BirthDateSelect v-model="birthDate" described-by="age-rule">
        <p v-if="errs.birthDate && errs.birthDate !== t.register.adultNote" class="hint field-error">{{ errs.birthDate }}</p>
        <p id="age-rule" class="hint" :class="{ 'field-error': errs.birthDate === t.register.adultNote }">{{ t.register.adultNote }}</p>
      </BirthDateSelect>
      <AccountTypeSelect v-model="accountType" />
      <ConsentCheckboxes v-model:terms="terms" v-model:privacy="privacy" />
      <button class="btn block" type="submit" :disabled="busy || !terms || !privacy">{{ t.register.submit }}</button>
    </form>
    <div class="links">
      <span>{{ t.register.haveAccount }} <RouterLink to="/login">{{ t.login.title }}</RouterLink></span>
    </div>
  </AuthFrame>
</template>

<style scoped>
/* First and last name share one line; both stay inside the card's width */
.names { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 var(--s3); }
@media (max-width: 599px) { .names { grid-template-columns: minmax(0, 1fr); } }
</style>
