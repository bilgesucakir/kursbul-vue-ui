<script setup lang="ts">
/**
 * Change the password. The API ends EVERY session after it (this one too: the token version changes), so on success
 * we forget the session here and go to the login page with a message.
 * An account without a password (Google / Apple only) gets an explanation: the API has no way to add one.
 */
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { accountApi } from '@/api/auth'
import FormField from '@/components/ui/FormField.vue'
import { useAccountContext } from '@/account/context'
import { setFlash } from '@/auth/flash'
import { session } from '@/auth/session'
import { errorMessage, t } from '@/i18n'
import { checkNewPassword } from '@/validation'

defineProps<{ hasPassword: boolean }>()

const router = useRouter()
const ctx = useAccountContext()
const currentPassword = ref('')
const newPassword = ref('')
const errs = ref<{ current: string | null; next: string | null }>({ current: null, next: null })
const busy = ref(false)

async function submit(): Promise<void> {
  const id = session.state.accountId
  if (!id) return
  ctx.notify(null)
  errs.value = {
    current: currentPassword.value ? null : t.account.password.currentRequired,
    next: checkNewPassword(newPassword.value),
  }
  if (errs.value.current || errs.value.next) return
  busy.value = true
  try {
    await accountApi.changePassword(id, { currentPassword: currentPassword.value, newPassword: newPassword.value })
    currentPassword.value = ''
    newPassword.value = ''
    setFlash('passwordChanged')
    session.clear()
    await router.replace('/login')
  } catch (e) {
    ctx.notify({ kind: 'error', text: errorMessage(e) })
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section aria-labelledby="password-title" class="block-section">
    <h2 id="password-title">{{ t.account.password.title }}</h2>
    <p v-if="!hasPassword">{{ t.account.password.none }}</p>
    <form v-else novalidate @submit.prevent="submit">
      <p class="muted">{{ t.account.password.sessionsNote }}</p>
      <FormField :label="t.account.password.current" :error="errs.current" v-slot="f">
        <input :id="f.id" v-model="currentPassword" type="password" autocomplete="current-password" maxlength="128"
          :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <FormField :label="t.account.password.next" :hint="t.account.password.rule" :error="errs.next" v-slot="f">
        <input :id="f.id" v-model="newPassword" type="password" autocomplete="new-password" maxlength="128"
          :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <button class="btn" type="submit" :disabled="busy">
        {{ busy ? t.account.password.working : t.account.password.submit }}
      </button>
    </form>
  </section>
</template>

<style scoped>
.block-section { margin-bottom: var(--s7); }
</style>
