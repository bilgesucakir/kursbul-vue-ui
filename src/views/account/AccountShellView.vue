<script setup lang="ts">
/**
 * Frame of the account area (Design 3.0, route meta design3 on /account): a navy band with the title, the person and the section pills, and under
 * it one column with the one message at the top and the section. Loads the account once and shares it (src/account/context.ts); sections show when it is there.
 */
import { computed, onMounted, provide, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { accountApi } from '@/api/auth'
import type { Account } from '@/api/types'
import AccountMenu from '@/components/account/AccountMenu.vue'
import CourtLines from '@/components/ui/CourtLines.vue'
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

/** The person on the band: the full name and the initials in a round badge. */
const fullName = computed(() => [account.value?.firstName, account.value?.lastName].filter(Boolean).join(' '))
const initials = computed(() => [account.value?.firstName, account.value?.lastName].map((n) => (n ?? '').trim().charAt(0)).join('').toLocaleUpperCase('tr-TR'))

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
  <div class="d3-theme d3-page account-area">
    <div class="band d3-band">
      <CourtLines class="court" />
      <div class="wrap">
        <h1>{{ t.account.title }}</h1>
        <p v-if="account" class="who" data-test="account-who">
          <span class="avatar" aria-hidden="true">{{ initials }}</span>
          <span class="who-text">
            <strong>{{ fullName }}</strong>
            <span class="who-mail">{{ account.email }}</span>
          </span>
        </p>
        <AccountMenu />
      </div>
    </div>

    <div class="wrap body">
      <div class="column">
        <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />
        <div v-if="loadError" class="pane"><ErrorState :message="loadError" @retry="reload" /></div>
        <RouterView v-else-if="account" />
        <div v-else class="pane"><SkeletonRows :rows="3" /></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.d3-page { background: var(--d3-page); color: var(--ink); padding-bottom: var(--gap-section); }
.wrap { max-width: var(--w-site); margin: 0 auto; padding-inline: var(--s4); }
.band { position: relative; overflow: hidden; background: var(--d3-band); color: var(--d3-on-band); padding: var(--s6) 0 var(--d3-band-bottom); }
.band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.court { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.08; pointer-events: none; color: var(--d3-on-band); }
.band .wrap { position: relative; }
h1 { margin: 0 0 var(--s4); font-size: var(--d3-fs-h1); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 1; color: var(--d3-on-band); }
.who { display: flex; align-items: center; gap: var(--s3); margin: 0 0 var(--s4); }
.avatar { display: grid; place-items: center; flex: none; width: var(--d3-size-logo-band); height: var(--d3-size-logo-band); border-radius: 50%; background: var(--d3-type-music); color: var(--d3-on-type); font-weight: 900; font-size: var(--d3-fs-lead); }
.who-text { display: grid; min-width: 0; }
.who-text strong { font-weight: 800; font-size: var(--d3-fs-lead); overflow-wrap: anywhere; }
.who-mail { color: var(--d3-on-band-soft); overflow-wrap: anywhere; }

.body { position: relative; margin-top: calc(-1 * var(--d3-overlap-phone)); }
.column { display: grid; gap: var(--s4); max-width: var(--d3-w-account); min-width: 0; align-content: start; }
.column :deep(.page-message:empty) { display: none; }
.pane { padding: var(--s5); border-radius: var(--d3-radius-card); background: var(--surface); }

/* Each section is one card with its title inside, a coloured bar before the title (as on the apply form); the old .surface inside it gives up its own card look */
.column :deep(section[aria-labelledby]) { min-width: 0; padding: var(--s5); border-radius: var(--d3-radius-card); background: var(--surface); --c: var(--d3-action); }
.column :deep(section[aria-labelledby] > .surface) { padding: 0; border-radius: 0; background: none; }
.column :deep(section[aria-labelledby]:nth-of-type(5n + 2)) { --c: var(--d3-type-sports); }
.column :deep(section[aria-labelledby]:nth-of-type(5n + 3)) { --c: var(--d3-type-crafts); }
.column :deep(section[aria-labelledby]:nth-of-type(5n + 4)) { --c: var(--d3-type-education); }
.column :deep(section[aria-labelledby]:nth-of-type(5n)) { --c: var(--d3-type-music); }
/* danger sections (delete the account, blocked kurums, sign out sessions) get the coral bar (owner, 2026-12-19); the attribute twice so it beats the colour cycle above */
.column :deep(section[aria-labelledby][aria-labelledby='delete-title']), .column :deep(section[aria-labelledby][aria-labelledby='blocked-title']), .column :deep(section[aria-labelledby][aria-labelledby='sessions-title']) { --c: var(--d3-type-art); }
.column :deep(section[aria-labelledby] > h2) { display: flex; align-items: center; gap: var(--s3); font-size: var(--d3-fs-h2); font-weight: 900; letter-spacing: -0.025em; }
.column :deep(section[aria-labelledby] > h2::before) { content: ''; flex: none; width: var(--s2); height: 1.3em; border-radius: var(--s1); background: var(--c); }
.column :deep(section[aria-labelledby] p) { margin-top: 0; }
/* the sections of one tab sit in a div (Güvenlik, Veri): space them like the rest */
.column :deep(div:has(> section[aria-labelledby])) { display: grid; gap: var(--s4); }

@media (min-width: 960px) {
  .body { margin-top: calc(-1 * var(--d3-overlap)); }
}
@media (max-width: 599px) {
  h1 { font-size: var(--d3-fs-h1-phone); }
  .band { padding-bottom: var(--d3-band-bottom-phone); }
  .pane, .column :deep(section[aria-labelledby]) { padding: var(--s4); }
}
</style>
