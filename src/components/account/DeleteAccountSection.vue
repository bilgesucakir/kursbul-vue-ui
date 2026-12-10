<script setup lang="ts">
/**
 * Delete the account (danger section). The page has the warning and one button, "Hesabı sil"; pressing it opens a dialog that
 * names what goes with the account and asks for the proof:
 *  - with a password: the password is the proof (the API refuses a deletion code for these accounts: 409 PASSWORD_REAUTH_REQUIRED)
 *  - without one (Google / Apple only): a code is mailed first (when the button is pressed), then it is typed in the dialog
 * The sole-owner note is only for kurum (manager) accounts. After the 204 the session is forgotten and the person lands on the
 * home page with a message. Navigation comes first: the app sends a signed-out visitor of a private page to the login page.
 */
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { accountApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import ReauthDialog from '@/components/account/ReauthDialog.vue'
import { useAccountContext } from '@/account/context'
import { setFlash } from '@/auth/flash'
import { session } from '@/auth/session'
import { RESEND_COOLDOWN_SECONDS } from '@/constants'
import { useCooldown } from '@/composables/useCooldown'
import { errorMessage, t } from '@/i18n'

const props = defineProps<{ hasPassword: boolean }>()

const router = useRouter()
const ctx = useAccountContext()
const cooldown = useCooldown()
const dialogOpen = ref(false)
const busy = ref(false)

const isManager = computed(() => ctx.account.value?.accountType === 'PROVIDER_MANAGER')

async function sendCode(): Promise<boolean> {
  const id = session.state.accountId
  if (!id) return false
  try {
    await accountApi.sendDeletionCode(id)
    cooldown.start(RESEND_COOLDOWN_SECONDS)
    ctx.notify({ kind: 'info', text: t.account.delete.codeSent })
    return true
  } catch (e) {
    ctx.notify({ kind: 'error', text: errorMessage(e) })
    if (e instanceof ApiError && e.code === 'CODE_COOLDOWN') cooldown.start(e.retryAfter ?? RESEND_COOLDOWN_SECONDS)
    return false
  }
}

/** "Hesabı sil": the dialog opens; an account without a password gets its code mailed first. */
async function open(): Promise<void> {
  ctx.notify(null)
  if (props.hasPassword) {
    dialogOpen.value = true
    return
  }
  busy.value = true
  const sent = await sendCode()
  busy.value = false
  if (sent) dialogOpen.value = true
}

async function resend(): Promise<void> {
  busy.value = true
  await sendCode()
  busy.value = false
}

async function confirm(value: string): Promise<void> {
  const id = session.state.accountId
  if (!id) return
  busy.value = true
  try {
    await accountApi.deleteAccount(id, props.hasPassword ? { password: value } : { code: value })
    setFlash('accountDeleted')
    await router.replace('/')
    session.clear()
  } catch (e) {
    dialogOpen.value = false
    // For example SOLE_PROVIDER_OWNER: the API's refusal, in our words.
    ctx.notify({ kind: 'error', text: errorMessage(e) })
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section aria-labelledby="delete-title" class="panel">
    <h2 id="delete-title">{{ t.account.delete.title }}</h2>
    <div class="surface">
      <p>{{ t.account.delete.text }}</p>
      <p v-if="isManager" data-test="sole-owner-note">{{ t.account.delete.soleOwnerNote }}</p>
      <button class="btn danger" type="button" :disabled="busy" data-test="delete-open" @click="open">{{ t.account.delete.open }}</button>

      <ReauthDialog
        :open="dialogOpen"
        :kind="hasPassword ? 'password' : 'code'"
        :title="t.account.delete.dialogTitle"
        :text="hasPassword ? t.account.delete.dialogText : t.account.delete.dialogTextCode"
        :confirm-label="t.account.delete.confirm"
        :busy="busy"
        tone="danger"
        :undoable="false"
        @confirm="confirm"
        @cancel="dialogOpen = false"
      >
        <button v-if="!hasPassword" type="button" class="btn quiet" :disabled="busy || cooldown.seconds.value > 0" data-test="resend-delete" @click="resend">
          {{ cooldown.seconds.value > 0 ? t.account.delete.resendIn(cooldown.seconds.value) : t.account.delete.resend }}
        </button>
      </ReauthDialog>
    </div>
  </section>
</template>
