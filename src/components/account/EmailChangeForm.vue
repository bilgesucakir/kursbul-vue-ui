<script setup lang="ts">
/**
 * Change the email address, in the steps the API defines (docs/13-auth.md "Settings"):
 *  - account WITH a password:    new address + current password (a code goes to the NEW address), then that code
 *  - account WITHOUT a password: a code goes to the CURRENT address; that code + new address (a code goes to the NEW address); then the new code
 * The page only asks for the new address and has one button, "Kod gönder". What the API needs besides it (the current password,
 * or the code mailed to the current address) is asked in a dialog after pressing it, so the page never holds a password field
 * and the new-address field is never prefilled (autocomplete off, a name of its own).
 * The API answers the same whether or not the new address is taken, so the text never promises that a mail was sent.
 * After the change the API ends every other session; this one keeps working (the next call refreshes the token by itself).
 */
import { ref } from 'vue'
import { accountApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import ReauthDialog from '@/components/account/ReauthDialog.vue'
import FormField from '@/components/ui/FormField.vue'
import { useAccountContext } from '@/account/context'
import { session } from '@/auth/session'
import { RESEND_COOLDOWN_SECONDS } from '@/constants'
import { useCooldown } from '@/composables/useCooldown'
import { errorMessage, t } from '@/i18n'
import { checkEmail } from '@/validation'

const props = defineProps<{ hasPassword: boolean; email: string }>()

type Stage = 'request' | 'confirm'
const ctx = useAccountContext()
const cooldown = useCooldown()

const stage = ref<Stage>('request')
const newEmail = ref('')
const newCode = ref('')
const emailError = ref<string | null>(null)
const codeError = ref<string | null>(null)
const dialogOpen = ref(false)
const busy = ref(false)

function id(): string {
  return session.state.accountId ?? ''
}

function fail(e: unknown): void {
  ctx.notify({ kind: 'error', text: errorMessage(e) })
  if (e instanceof ApiError && e.code === 'CODE_COOLDOWN') cooldown.start(e.retryAfter ?? RESEND_COOLDOWN_SECONDS)
}

const isCode = (v: string) => /^[0-9]{6}$/.test(v.trim())

/** Accounts without a password: a code goes to the CURRENT address. */
async function sendOldCode(): Promise<boolean> {
  try {
    await accountApi.sendEmailChangeCode(id())
    cooldown.start(RESEND_COOLDOWN_SECONDS)
    ctx.notify({ kind: 'info', text: t.account.email.oldCodeSent })
    return true
  } catch (e) {
    fail(e)
    return false
  }
}

/** "Kod gönder": check the address, then ask for what the API needs (the password, or the code of the current address). */
async function start(): Promise<void> {
  ctx.notify(null)
  emailError.value = checkEmail(newEmail.value)
  if (emailError.value) return
  if (props.hasPassword) {
    dialogOpen.value = true
    return
  }
  busy.value = true
  const sent = await sendOldCode()
  busy.value = false
  if (sent) dialogOpen.value = true
}

async function resendOldCode(): Promise<void> {
  busy.value = true
  await sendOldCode()
  busy.value = false
}

/** The dialog gave the password (or the code): ask for the change; a code goes to the new address. */
async function requestChange(value: string): Promise<void> {
  busy.value = true
  try {
    await accountApi.requestEmailChange(id(), {
      newEmail: newEmail.value.trim(),
      ...(props.hasPassword ? { currentPassword: value } : { code: value }),
    })
    dialogOpen.value = false
    stage.value = 'confirm'
    newCode.value = ''
    cooldown.start(RESEND_COOLDOWN_SECONDS)
    ctx.notify({ kind: 'info', text: t.account.email.newCodeSent })
  } catch (e) {
    dialogOpen.value = false
    fail(e)
  } finally {
    busy.value = false
  }
}

async function confirm(): Promise<void> {
  ctx.notify(null)
  codeError.value = null
  if (!isCode(newCode.value)) {
    codeError.value = t.account.delete.codeRequired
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
  stage.value = 'request'
  newEmail.value = ''
  newCode.value = ''
  emailError.value = null
  codeError.value = null
}

function restart(): void {
  ctx.notify(null)
  reset()
}
</script>

<template>
  <section aria-labelledby="email-title" class="panel">
    <h2 id="email-title">{{ t.account.email.title }}</h2>
    <div class="surface">
      <p>{{ t.account.email.current(email) }}</p>

      <!-- the new address; "Kod gönder" then asks the password (or the code of the current address) in a dialog -->
      <form v-if="stage === 'request'" novalidate autocomplete="off" @submit.prevent="start">
        <FormField :label="t.account.email.newEmail" :error="emailError" v-slot="f">
          <input :id="f.id" v-model="newEmail" type="email" name="kb-new-email-address" autocomplete="off" maxlength="254"
            autocapitalize="none" spellcheck="false" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="new-email" />
        </FormField>
        <button class="btn" type="submit" :disabled="busy" data-test="send-code">{{ t.account.email.request }}</button>
      </form>

      <!-- the code from the new address -->
      <form v-else novalidate autocomplete="off" @submit.prevent="confirm">
        <p>{{ t.account.email.confirmIntro(newEmail.trim()) }}</p>
        <FormField :label="t.account.email.newCode" :error="codeError" v-slot="f">
          <input :id="f.id" v-model="newCode" class="code-input" type="text" inputmode="numeric" autocomplete="one-time-code"
            maxlength="6" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="new-code" />
        </FormField>
        <div class="btn-row">
          <button class="btn" type="submit" :disabled="busy" data-test="confirm-email">{{ t.account.email.confirm }}</button>
          <button class="btn secondary" type="button" :disabled="busy || cooldown.seconds.value > 0" data-test="resend" @click="start">
            {{ cooldown.seconds.value > 0 ? t.account.email.resendIn(cooldown.seconds.value) : t.account.email.resend }}
          </button>
          <button class="btn quiet" type="button" :disabled="busy" @click="restart">{{ t.account.email.restart }}</button>
        </div>
      </form>

      <ReauthDialog
        :open="dialogOpen"
        :kind="hasPassword ? 'password' : 'code'"
        :title="hasPassword ? t.account.email.passwordDialogTitle : t.account.email.codeDialogTitle"
        :text="hasPassword ? t.account.email.passwordDialogText : t.account.email.codeDialogText"
        :confirm-label="t.account.email.request"
        :busy="busy"
        @confirm="requestChange"
        @cancel="dialogOpen = false"
      >
        <button v-if="!hasPassword" type="button" class="btn quiet" :disabled="busy || cooldown.seconds.value > 0" data-test="resend-old" @click="resendOldCode">
          {{ cooldown.seconds.value > 0 ? t.account.email.resendIn(cooldown.seconds.value) : t.account.email.resend }}
        </button>
      </ReauthDialog>
    </div>
  </section>
</template>
