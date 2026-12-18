<script setup lang="ts">
/**
 * Frame of the account area: title, section menu, the one message at the top, and the section.
 * Loads the account once and shares it (src/account/context.ts); sections show when it is there.
 */
import { onMounted, provide, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { accountApi } from '@/api/auth'
import type { Account } from '@/api/types'
import AccountMenu from '@/components/account/AccountMenu.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { accountContextKey } from '@/account/context'
import type { PageNotice } from '@/account/context'
import { session } from '@/auth/session'
import { errorMessage, t } from '@/i18n'

const route = useRoute()
const account = ref<Account | null>(null)
const loadError = ref<string | null>(null)
const notice = ref<PageNotice | null>(null)

async function reload(): Promise<void> {
  const id = session.state.accountId
  if (!id) return
  loadError.value = null
  try {
    account.value = await accountApi.get(id)
    // The menu shows the interests tab for USER accounts only (UX; the API decides).
    if (session.state.accountId === id) session.state.accountType = account.value.accountType
  } catch (e) {
    loadError.value = errorMessage(e)
  }
}

function notify(n: PageNotice | null): void {
  notice.value = n
  // The message sits at the top; bring it into view when the section is long.
  if (n) document.getElementById('main')?.scrollIntoView?.({ block: 'start' })
}

provide(accountContextKey, {
  account,
  setAccount: (a) => {
    account.value = a
  },
  reload,
  notify,
})

onMounted(reload)
// A message belongs to the section it was made in.
watch(() => route.path, () => (notice.value = null))
</script>

<template>
  <section class="account-area">
    <h1>{{ t.account.title }}</h1>
    <AccountMenu />
    <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />
    <ErrorState v-if="loadError" :message="loadError" @retry="reload" />
    <RouterView v-else-if="account" />
    <SkeletonRows v-else :rows="3" />
  </section>
</template>

<style scoped>
/* Each section is its own surface, separated by space; they keep a form's width */
.account-area :deep(.panel) { max-width: var(--w-form); margin-bottom: var(--s5); }
/* the sign-in methods are a narrow column so the Google and Apple buttons fit without stretching */
.account-area :deep(.panel.narrow) { max-width: var(--w-auth); }
.account-area :deep(.panel h2) { margin-bottom: var(--gap-block); }
.account-area :deep(.panel p) { margin-top: 0; }
</style>
