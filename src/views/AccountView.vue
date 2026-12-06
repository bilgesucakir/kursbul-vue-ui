<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { accountApi } from '@/api/auth'
import type { Account } from '@/api/types'
import PageMessage from '@/components/ui/PageMessage.vue'
import { session } from '@/auth/session'
import { errorMessage, t } from '@/i18n'

const router = useRouter()
const account = ref<Account | null>(null)
const error = ref<string | null>(null)
const busy = ref(false)

onMounted(async () => {
  const id = session.state.accountId
  if (!id) return
  try {
    account.value = await accountApi.get(id)
  } catch (e) {
    error.value = errorMessage(e)
  }
})

async function logout(): Promise<void> {
  busy.value = true
  await session.logout()
  await router.replace('/login')
}

async function logoutAll(): Promise<void> {
  const id = session.state.accountId
  if (!id) return
  busy.value = true
  error.value = null
  try {
    await accountApi.revokeAllSessions(id)
    // The API has ended every session, including this one: just forget the tokens here.
    session.clear()
    await router.replace('/login')
  } catch (e) {
    error.value = errorMessage(e)
    busy.value = false
  }
}
</script>

<template>
  <section class="card">
    <PageMessage kind="error" :message="error" />
    <template v-if="account">
      <h1>{{ t.account.welcome(account.firstName) }}</h1>
      <p :class="['alert', account.emailVerified ? 'ok' : 'error']">
        {{ account.emailVerified ? t.account.emailVerified : t.account.emailNotVerified }}
      </p>
    </template>
    <p v-else-if="!error" class="muted">{{ t.common.loading }}</p>
    <button class="btn secondary block" type="button" :disabled="busy" @click="logout">{{ t.account.logout }}</button>
    <button class="btn secondary block" type="button" :disabled="busy" @click="logoutAll">{{ t.account.logoutAll }}</button>
  </section>
</template>
