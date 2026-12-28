<script setup lang="ts">
/**
 * After sign-in when the terms or the privacy notice have a new version (Account.legalUpdateRequired): both are read and accepted before anything
 * else, as in the apps. The router guard sends every page here until then; the texts, Destek and signing out stay open.
 */
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { accountApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import { legalApi } from '@/api/legal'
import type { LegalVersions } from '@/api/types'
import AuthFrame from '@/components/AuthFrame.vue'
import ConsentCheckboxes from '@/components/ConsentCheckboxes.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import { safeReturnPath } from '@/auth/returnPath'
import { session } from '@/auth/session'
import { errorMessage, t } from '@/i18n'

const route = useRoute()
const router = useRouter()
const versions = ref<LegalVersions | null>(null)
const loadError = ref<string | null>(null)
const terms = ref(false)
const privacy = ref(false)
const error = ref<string | null>(null)
const busy = ref(false)

async function load(): Promise<void> {
  loadError.value = null
  try {
    versions.value = await legalApi.versions()
  } catch (e) {
    loadError.value = errorMessage(e)
  }
}
onMounted(load)

async function accept(): Promise<void> {
  const id = session.state.accountId
  const v = versions.value
  if (!id || !v || busy.value || !terms.value || !privacy.value) return
  error.value = null
  busy.value = true
  try {
    await accountApi.acceptLegal(id, { termsVersion: v.terms.version, privacyVersion: v.privacy.version })
    session.legalAccepted()
    await router.replace(safeReturnPath(route.query.redirect) ?? (await session.homePath()))
  } catch (e) {
    error.value = errorMessage(e)
    if (e instanceof ApiError && e.code === 'LEGAL_VERSION_OUTDATED') {
      // A newer text came out while this page was open: read it again
      terms.value = false
      privacy.value = false
      await load()
    }
  } finally {
    busy.value = false
  }
}

async function logout(): Promise<void> {
  await session.logout()
  await router.replace('/')
}
</script>

<template>
  <AuthFrame :title="t.legalUpdate.title" :lead="t.legalUpdate.intro">
    <PageMessage kind="error" :message="error" />
    <ErrorState v-if="loadError" :message="loadError" @retry="load" />
    <form v-else novalidate @submit.prevent="accept">
      <ConsentCheckboxes v-model:terms="terms" v-model:privacy="privacy" />
      <button class="btn block" type="submit" :disabled="busy || !versions || !terms || !privacy" data-test="accept">{{ t.legalUpdate.submit }}</button>
    </form>
    <button class="btn quiet block" type="button" data-test="logout" @click="logout">{{ t.legalUpdate.logout }}</button>
  </AuthFrame>
</template>
