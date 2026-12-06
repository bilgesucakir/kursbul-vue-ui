<script setup lang="ts">
/**
 * Change the email address, in the steps the API defines (docs/13-auth.md "Settings"):
 *  - account WITH a password:    1. new address + current password (a code goes to the NEW address)   2. that code
 *  - account WITHOUT a password: 1. a code goes to the CURRENT address   2. that code + new address (a code goes to the NEW address)   3. the new code
 * The API answers the same whether or not the new address is taken, so the text never promises that a mail was sent.
 * After the change the API ends every other session; this one keeps working (the next call refreshes the token by itself).
 */
import { computed, ref } from 'vue'
import { accountApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import FormField from '@/components/ui/FormField.vue'
import { useAccountContext } from '@/account/context'
import { session } from '@/auth/session'
import { RESEND_COOLDOWN_SECONDS } from '@/constants'
import { useCooldown } from '@/composables/useCooldown'
import { errorMessage, t } from '@/i18n'
import { checkEmail } from '@/validation'

const props = defineProps<{ hasPassword: boolean; email: string }>()

type Stage = 'old' | 'request' | 'confirm'
const ctx = useAccountContext()
const cooldown = useCooldown()

const stage = ref<Stage>(props.hasPassword ? 'request' : 'old')
const newEmail = ref('')
const currentPassword = ref('')
const oldCode = ref('')
const newCode = ref('')
const errs = ref<{ email: string | null; password: string | null; code: string | null }>({ email: null, password: null, code: null })
const busy = ref(false)

const total = computed(() => (props.hasPassword ? 2 : 3))
const stepNumber = computed(() => {
  if (props.hasPassword) return stage.value === 'request' ? 1 : 2
  return stage.value === 'old' ? 1 : stage.value === 'request' ? 2 : 3
})

function id(): string {
  return session.state.accountId ?? ''
}

function fail(e: unknown): void {
  ctx.notify({ kind: 'error', text: errorMessage(e) })
  if (e instanceof ApiError && e.code === 'CODE_COOLDOWN') cooldown.start(e.retryAfter ?? RESEND_COOLDOWN_SECONDS)
}

function clearErrors(): void {
  errs.value = { email: null, password: null, code: null }
}

const isCode = (v: string) => /^[0-9]{6}$/.test(v.trim())

/** Accounts without a password: a code goes to the CURRENT address. */
async function sendOldCode(): Promise<void> {
  ctx.notify(null)
  busy.value = true
  try {
    await accountApi.sendEmailChangeCode(id())
    stage.value = 'request'
    cooldown.start(RESEND_COOLDOWN_SECONDS)
    ctx.notify({ kind: 'info', text: t.account.email.oldCodeSent })
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
}

/** Asks for the change; a code goes to the new address. Used for the first send and for "send again". */
async function requestChange(): Promise<void> {
  ctx.notify(null)
  clearErrors()
  errs.value = {
    email: checkEmail(newEmail.value),
    password: props.hasPassword && !currentPassword.value ? t.account.password.currentRequired : null,
    code: !props.hasPassword && !isCode(oldCode.value) ? t.account.delete.codeRequired : null,
  }
  if (errs.value.email || errs.value.password || errs.value.code) return
  busy.value = true
  try {
    await accountApi.requestEmailChange(id(), {
      newEmail: newEmail.value.trim(),
      ...(props.hasPassword ? { currentPassword: currentPassword.value } : { code: oldCode.value.trim() }),
    })
    stage.value = 'confirm'
    newCode.value = ''
    cooldown.start(RESEND_COOLDOWN_SECONDS)
    ctx.notify({ kind: 'info', text: t.account.email.newCodeSent })
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
}

async function confirm(): Promise<void> {
  ctx.notify(null)
  clearErrors()
  if (!isCode(newCode.value)) {
    errs.value.code = t.account.delete.codeRequired
    return
  }
  busy.value = true
  try {
    await accountApi.confirmEmailChange(id(), newCode.value.trim())
    reset()
    await ctx.reload()
    ctx.notify({ kind: 'success', text: t.account.email.done })
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
}

function reset(): void {
  stage.value = props.hasPassword ? 'request' : 'old'
  newEmail.value = ''
  currentPassword.value = ''
  oldCode.value = ''
  newCode.value = ''
  clearErrors()
}

function restart(): void {
  ctx.notify(null)
  clearErrors()
  newCode.value = ''
  oldCode.value = ''
  stage.value = props.hasPassword ? 'request' : 'old'
}
</script>

<template>
  <section aria-labelledby="email-title" class="block-section">
    <h2 id="email-title">{{ t.account.email.title }}</h2>
    <p>{{ t.account.email.current(email) }}</p>
    <p class="muted">{{ t.account.email.step(stepNumber, total) }}</p>

    <!-- no password, step 1: a code to the current address -->
    <div v-if="stage === 'old'">
      <p>{{ t.account.email.oldIntro }}</p>
      <button class="btn" type="button" :disabled="busy" @click="sendOldCode">{{ t.account.email.sendOldCode }}</button>
    </div>

    <!-- new address (+ password, or the code from the current address) -->
    <form v-else-if="stage === 'request'" novalidate @submit.prevent="requestChange">
      <p>{{ t.account.email.requestIntro }}</p>
      <FormField v-if="!hasPassword" :label="t.account.email.oldCode" :error="errs.code" v-slot="f">
        <input :id="f.id" v-model="oldCode" class="code-input" type="text" inputmode="numeric" autocomplete="one-time-code"
          maxlength="6" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <FormField :label="t.account.email.newEmail" :error="errs.email" v-slot="f">
        <input :id="f.id" v-model="newEmail" type="email" autocomplete="email" maxlength="254"
          :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <FormField v-if="hasPassword" :label="t.account.password.current" :hint="t.account.email.passwordHint" :error="errs.password" v-slot="f">
        <input :id="f.id" v-model="currentPassword" type="password" autocomplete="current-password" maxlength="128"
          :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <div class="btn-row">
        <button class="btn" type="submit" :disabled="busy">{{ t.account.email.request }}</button>
        <button v-if="!hasPassword" class="btn secondary" type="button" :disabled="busy || cooldown.seconds.value > 0" @click="sendOldCode">
          {{ cooldown.seconds.value > 0 ? t.account.email.resendIn(cooldown.seconds.value) : t.account.email.resend }}
        </button>
      </div>
    </form>

    <!-- the code from the new address -->
    <form v-else novalidate @submit.prevent="confirm">
      <p>{{ t.account.email.confirmIntro(newEmail.trim()) }}</p>
      <FormField :label="t.account.email.newCode" :error="errs.code" v-slot="f">
        <input :id="f.id" v-model="newCode" class="code-input" type="text" inputmode="numeric" autocomplete="one-time-code"
          maxlength="6" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <div class="btn-row">
        <button class="btn" type="submit" :disabled="busy">{{ t.account.email.confirm }}</button>
        <button v-if="hasPassword" class="btn secondary" type="button" :disabled="busy || cooldown.seconds.value > 0" @click="requestChange">
          {{ cooldown.seconds.value > 0 ? t.account.email.resendIn(cooldown.seconds.value) : t.account.email.resend }}
        </button>
        <button class="btn quiet" type="button" :disabled="busy" @click="restart">{{ t.account.email.restart }}</button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.block-section { margin-bottom: var(--s7); }
</style>
