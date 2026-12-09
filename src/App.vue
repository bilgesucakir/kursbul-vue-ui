<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import RouteProgress from '@/components/RouteProgress.vue'
import { session } from '@/auth/session'
import { t } from '@/i18n'
import AdminLayout from '@/layouts/AdminLayout.vue'
import AuthLayout from '@/layouts/AuthLayout.vue'
import PanelLayout from '@/layouts/PanelLayout.vue'
import PublicLayout from '@/layouts/PublicLayout.vue'

const router = useRouter()
const route = useRoute()

const layouts = { public: PublicLayout, panel: PanelLayout, auth: AuthLayout, admin: AdminLayout }
const layout = computed(() => layouts[route.meta.layout ?? 'public'])

// If the session ends anywhere (failed refresh, revoke-all), leave pages that need a login.
watch(
  () => session.state.accountId,
  (id) => {
    if (id === null && !route.meta.guestOnly && !route.meta.public) void router.replace('/login')
  },
)

/** The skip link: go straight to the content (both layouts have <main id="main">). */
function skip(): void {
  document.getElementById('main')?.focus()
}
</script>

<template>
  <a class="skip-link" href="#main" @click.prevent="skip">{{ t.a11y.skip }}</a>
  <RouteProgress />
  <component :is="layout">
    <RouterView />
  </component>
</template>
