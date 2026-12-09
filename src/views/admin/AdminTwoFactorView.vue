<script setup lang="ts">
/**
 * Enrolment of two-factor sign-in for the admin's own account (API doc 23 section 9): start, show the key as text
 * (no QR code, no library), confirm with the first code, show the recovery codes once.
 * The key, the otpauth address and the recovery codes live only in this page's memory; they are dropped when the page leaves
 * that step. An admin whose admin calls answer 403 ADMIN_2FA_REQUIRED is sent here (AdminLayout).
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { twoFactorApi } from '@/api/admin'
import type { TwoFactorStatus } from '@/api/adminTypes'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { copyText } from '@/admin/clipboard'
import { twoFactorErrorMessage } from '@/admin/errors'
import { session } from '@/auth/session'
import { usePageTitle } from '@/composables/usePageTitle'
import { t } from '@/i18n'

type Step = 'loading' | 'error' | 'enabled' | 'start' | 'confirm' | 'recovery'

const router = useRouter()
const step = ref<Step>('loading')
const loadError = ref<string | null>(null)
const status = ref<TwoFactorStatus | null>(null)
const error = ref<string | null>(null)
const copyNote = ref<string | null>(null)
const busy = ref(false)
const code = ref('')
const codeError = ref<string | null>(null)
usePageTitle(() => t.twoFactor.setup.title)

// Shown once; dropped as soon as the step is left.
const secret = ref('')
const uri = ref('')
const recoveryCodes = ref<string[]>([])

const accountId = computed(() => session.state.accountId)

async function load(): Promise<void> {
  step.value = 'loading'
  loadError.value = null
  const id = accountId.value
  if (!id) return
  try {
    status.value = await twoFactorApi.status(id)
    step.value = status.value.enabled ? 'enabled' : 'start'
  } catch (e) {
    loadError.value = twoFactorErrorMessage(e)
    step.value = 'error'
  }
}
onMounted(load)

async function start(): Promise<void> {
  const id = accountId.value
  if (!id) return
  error.value = null
  copyNote.value = null
  busy.value = true
  try {
    const r = await twoFactorApi.startEnrolment(id)
    secret.value = r.secret
    uri.value = r.otpauthUri
    code.value = ''
    codeError.value = null
    step.value = 'confirm'
  } catch (e) {
    error.value = twoFactorErrorMessage(e)
  } finally {
    busy.value = false
  }
}

async function confirm(): Promise<void> {
  const id = accountId.value
  if (!id) return
  error.value = null
  codeError.value = null
  const value = code.value.trim()
  if (!/^[0-9]{6}$/.test(value)) {
    codeError.value = t.twoFactor.setup.badFormat
    return
  }
  busy.value = true
  try {
    const r = await twoFactorApi.confirm(id, value)
    recoveryCodes.value = r.recoveryCodes
    secret.value = ''
    uri.value = ''
    code.value = ''
    copyNote.value = null
    step.value = 'recovery'
  } catch (e) {
    error.value = twoFactorErrorMessage(e)
    code.value = ''
  } finally {
    busy.value = false
  }
}

async function copy(text: string): Promise<void> {
  copyNote.value = (await copyText(text)) ? t.twoFactor.setup.copied : t.twoFactor.setup.copyFailed
}

async function done(): Promise<void> {
  recoveryCodes.value = []
  await router.replace('/admin')
}
</script>

<template>
  <h1>{{ t.twoFactor.setup.title }}</h1>
  <SkeletonRows v-if="step === 'loading'" :rows="2" />
  <ErrorState v-else-if="step === 'error'" :message="loadError" @retry="load" />

  <div v-else class="surface block">
    <PageMessage kind="error" :message="error" />

    <template v-if="step === 'enabled'">
      <h2>{{ t.twoFactor.setup.enabledTitle }}</h2>
      <p>{{ t.twoFactor.setup.enabledText }}</p>
      <p v-if="status" class="muted">{{ t.twoFactor.setup.recoveryLeft(status.recoveryCodesRemaining) }}</p>
      <RouterLink to="/admin" class="btn">{{ t.twoFactor.setup.goToPanel }}</RouterLink>
    </template>

    <template v-else-if="step === 'start'">
      <p>{{ t.twoFactor.setup.needed }}</p>
      <p v-if="status?.enrolmentPending" class="muted">{{ t.twoFactor.setup.pending }}</p>
      <button type="button" class="btn" :disabled="busy" data-test="start" @click="start">
        {{ busy ? t.twoFactor.setup.starting : t.twoFactor.setup.start }}
      </button>
    </template>

    <template v-else-if="step === 'confirm'">
      <h2>{{ t.twoFactor.setup.stepKey }}</h2>
      <p>{{ t.twoFactor.setup.keyText }}</p>
      <p class="label">{{ t.twoFactor.setup.keyLabel }}</p>
      <p class="secret" data-test="secret">{{ secret }}</p>
      <div class="btn-row">
        <button type="button" class="btn secondary small" data-test="copy-secret" @click="copy(secret)">{{ t.twoFactor.setup.copy }}</button>
      </div>
      <p class="label">{{ t.twoFactor.setup.uriLabel }}</p>
      <p class="secret uri" data-test="uri">{{ uri }}</p>
      <p class="muted">{{ t.twoFactor.setup.uriHint }}</p>
      <div class="btn-row">
        <button type="button" class="btn secondary small" data-test="copy-uri" @click="copy(uri)">{{ t.twoFactor.setup.copy }}</button>
      </div>
      <PageMessage kind="info" :message="copyNote" />

      <h2>{{ t.twoFactor.setup.stepConfirm }}</h2>
      <form novalidate @submit.prevent="confirm">
        <p>{{ t.twoFactor.setup.confirmText }}</p>
        <FormField :label="t.twoFactor.setup.codeLabel" :error="codeError" width="short" v-slot="f">
          <input :id="f.id" v-model="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="code" />
        </FormField>
        <button type="submit" class="btn" :disabled="busy" data-test="confirm">{{ busy ? t.twoFactor.setup.confirming : t.twoFactor.setup.confirm }}</button>
      </form>
    </template>

    <template v-else-if="step === 'recovery'">
      <h2>{{ t.twoFactor.setup.recoveryTitle }}</h2>
      <PageMessage kind="warning" :message="t.twoFactor.setup.recoveryWarning" />
      <ul class="codes" data-test="recovery-codes">
        <li v-for="c in recoveryCodes" :key="c">{{ c }}</li>
      </ul>
      <PageMessage kind="info" :message="copyNote" />
      <div class="btn-row">
        <button type="button" class="btn secondary" data-test="copy-codes" @click="copy(recoveryCodes.join('\n'))">{{ t.twoFactor.setup.copyAll }}</button>
        <button type="button" class="btn" data-test="done" @click="done">{{ t.twoFactor.setup.saved }}</button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.block { margin-top: var(--s4); max-width: var(--w-form); }
.label { margin: var(--s4) 0 var(--s1); font-weight: var(--fw-label); }
.secret { margin: 0 0 var(--s2); padding: var(--s3); background: var(--sunk); border-radius: var(--radius); font-variant-numeric: tabular-nums; letter-spacing: 0.04em; overflow-wrap: anywhere; user-select: all; }
.secret.uri { font-size: var(--fs-small); }
.codes { list-style: none; margin: 0 0 var(--s4); padding: var(--s3); background: var(--sunk); border-radius: var(--radius); display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--w-field-short), 1fr)); gap: var(--s2); font-weight: var(--fw-label); font-variant-numeric: tabular-nums; letter-spacing: 0.04em; }
h2 { margin-top: var(--s5); }
h2:first-child { margin-top: 0; }
</style>
