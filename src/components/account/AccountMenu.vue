<script setup lang="ts">
/** The sections of the account area, as tabs that wrap on a phone. The links are the routes in router/index.ts. */
import { computed } from 'vue'
import TabNav from '@/components/ui/TabNav.vue'
import type { TabItem } from '@/components/ui/TabNav.vue'
import { session } from '@/auth/session'
import { t } from '@/i18n'

const items = computed<TabItem[]>(() => [
  { to: '/account', label: t.account.menu.profile, exact: true },
  // Interests are for USER accounts only (doc 17); a manager never sees the tab.
  ...(session.state.accountType === 'USER' ? [{ to: '/account/interests', label: t.account.menu.interests }] : []),
  { to: '/account/notifications', label: t.notifications.accountMenu },
  // Blocked kurums are for USER accounts only (API doc 21).
  ...(session.state.accountType === 'USER' ? [{ to: '/account/blocked', label: t.chatEntry.blocked.title }] : []),
  { to: '/account/security', label: t.account.menu.security },
  { to: '/account/logins', label: t.account.menu.logins },
  { to: '/account/data', label: t.account.menu.data },
])
</script>

<template>
  <TabNav :items="items" :label="t.account.menuLabel" />
</template>
