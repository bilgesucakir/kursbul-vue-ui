<script setup lang="ts">
/**
 * Delete the account (danger section).
 *  - with a password: the password is the proof (the API refuses a deletion code for these accounts: 409 PASSWORD_REAUTH_REQUIRED)
 *  - without one (Google / Apple only): a code is mailed first, then it is typed here
 * Then the dialog names what goes with it. After the 204 the session is forgotten and the person lands on the home page with a message.
 * Navigation comes first: the app sends a signed-out visitor of a private page to the login page.
 */
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { accountApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import FormField from '@/components/ui/FormField.vue'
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
const password = ref('')
const code = ref('')
const codeSent = ref(false)
const fieldError = ref<string | null>(null)
const dialogOpen = ref(false)
const busy = ref(false)

async function sendCode(): Promise<void> {
  const id = session.state.accountId
  if (!id) return
  ctx.notify(null)
  busy.value = true
  try {
    await accountApi.sendDeletionCode(id)
    codeSent.value = true
    cooldown.start(RESEND_COOLDOWN_SECONDS)
    ctx.notify({ kind: 'info', text: t.account.delete.codeSent })
  } catch (e) {
    ctx.notify({ kind: 'error', text: errorMessage(e) })
    if (e instanceof ApiError && e.code === 'CODE_COOLDOWN') cooldown.start(e.retryAfter ?? RESEND_COOLDOWN_SECONDS)
  } finally {
    busy.value = false
  }
}

function openDialog(): void {
  ctx.notify(null)
  if (props.hasPassword) fieldError.value = password.value ? null : t.account.delete.passwordRequired
  else fieldError.value = /^[0-9]{6}$/.test(code.value.trim()) ? null : t.account.delete.codeRequired
  if (!fieldError.value) dialogOpen.value = true
}

async function confirm(): Promise<void> {
  const id = session.state.accountId
  if (!id) return
  busy.value = true
  try {
    await accountApi.deleteAccount(id, props.hasPassword ? { password: password.value } : { code: code.value.trim() })
    password.value = ''
    code.value = ''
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
  <section aria-labelledby="delete-title" class="danger-zone">
    <h2 id="delete-title">{{ t.account.delete.title }}</h2>
    <p>{{ t.account.delete.text }}</p>

    <form v-if="hasPassword" novalidate @submit.prevent="openDialog">
      <FormField :label="t.account.password.current" :hint="t.account.delete.passwordHint" :error="fieldError" v-slot="f">
        <input :id="f.id" v-model="password" type="password" autocomplete="current-password" maxlength="128"
          :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <button class="btn danger" type="submit" :disabled="busy">{{ t.account.delete.open }}</button>
    </form>

    <div v-else-if="!codeSent">
      <p>{{ t.account.delete.codeIntro }}</p>
      <button class="btn secondary" type="button" :disabled="busy" @click="sendCode">{{ t.account.delete.sendCode }}</button>
    </div>

    <form v-else novalidate @submit.prevent="openDialog">
      <FormField :label="t.common.code" :error="fieldError" v-slot="f">
        <input :id="f.id" v-model="code" class="code-input" type="text" inputmode="numeric" autocomplete="one-time-code"
          maxlength="6" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <div class="btn-row">
        <button class="btn danger" type="submit" :disabled="busy">{{ t.account.delete.open }}</button>
        <button class="btn secondary" type="button" :disabled="busy || cooldown.seconds.value > 0" @click="sendCode">
          {{ cooldown.seconds.value > 0 ? t.account.delete.resendIn(cooldown.seconds.value) : t.account.delete.resend }}
        </button>
      </div>
    </form>

    <ConfirmDialog
      :open="dialogOpen"
      :title="t.account.delete.dialogTitle"
      :text="t.account.delete.dialogText"
      :confirm-label="t.account.delete.confirm"
      :busy="busy"
      @confirm="confirm"
      @cancel="dialogOpen = false"
    />
  </section>
</template>

<style scoped>
.danger-zone { padding-top: var(--s5); border-top: 1px solid var(--error); }
.danger-zone h2 { color: var(--error); }
</style>
