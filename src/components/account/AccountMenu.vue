<script setup lang="ts">
/** The sections of the account area, as tabs that wrap on a phone. The links are the routes in router/index.ts. */
import { computed } from 'vue'
import TabNav from '@/components/ui/TabNav.vue'
import type { TabItem } from '@/components/ui/TabNav.vue'
import { t } from '@/i18n'

const items = computed<TabItem[]>(() => [
  { to: '/account', label: t.account.menu.profile, exact: true },
  { to: '/account/security', label: t.account.menu.security },
  { to: '/account/logins', label: t.account.menu.logins },
  { to: '/account/data', label: t.account.menu.data },
])
</script>

<template>
  <TabNav :items="items" :label="t.account.menuLabel" />
</template>
