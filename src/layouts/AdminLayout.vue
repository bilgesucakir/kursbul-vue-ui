<script setup lang="ts">
/**
 * Frame of the admin panel (docs/admin-panel.md section 1): the shared site header (with a small "Admin" label next to the
 * wordmark), a left menu on wide screens and a "Menü" button on phones, and the content. Built like PanelLayout.
 * An answer 403 ADMIN_2FA_REQUIRED from any admin call sends the admin to the two-factor setup (central handling).
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { onTwoFactorRequired } from '@/api/admin'
import AppIcon from '@/components/ui/AppIcon.vue'
import NavLink from '@/components/ui/NavLink.vue'
import SiteHeader from '@/components/SiteHeader.vue'
import SiteFooter from '@/components/SiteFooter.vue'
import { t } from '@/i18n'

const route = useRoute()
const router = useRouter()
const open = ref(false)

interface MenuItem {
  to: string
  label: () => string
  exact?: boolean
}

const items: MenuItem[] = [
  { to: '/admin', label: () => t.admin.menu.overview, exact: true },
  { to: '/admin/reports', label: () => t.admin.menu.reports },
  { to: '/admin/accounts', label: () => t.admin.menu.accounts },
  { to: '/admin/providers', label: () => t.admin.menu.providers },
  { to: '/admin/courses', label: () => t.admin.menu.courses },
  { to: '/admin/applications', label: () => t.admin.menu.applications },
  { to: '/admin/images', label: () => t.admin.menu.images },
  { to: '/admin/memberships', label: () => t.admin.menu.memberships },
  { to: '/admin/branches', label: () => t.admin.menu.branches },
  { to: '/admin/promotions', label: () => t.admin.menu.promotions },
  { to: '/admin/activity', label: () => t.admin.menu.activity },
]

watch(() => route.fullPath, () => (open.value = false))

let stopHandler: (() => void) | null = null
onMounted(() => {
  stopHandler = onTwoFactorRequired(() => {
    if (route.path !== '/admin/two-factor') void router.replace('/admin/two-factor')
  })
})
onBeforeUnmount(() => stopHandler?.())
</script>

<template>
  <SiteHeader />
  <div class="admin">
    <aside class="side">
      <button type="button" class="menu-toggle" :aria-expanded="open" aria-controls="admin-menu" @click="open = !open">
        <AppIcon :name="open ? 'close' : 'menu'" />
        {{ t.admin.menuButton }}
      </button>
      <nav id="admin-menu" :aria-label="t.admin.menuLabel" :class="['menu', { open }]">
        <ul>
          <li v-for="item in items" :key="item.to">
            <NavLink :to="item.to" :exact="item.exact">{{ item.label() }}</NavLink>
          </li>
        </ul>
      </nav>
    </aside>
    <main id="main" tabindex="-1" class="content">
      <slot />
    </main>
  </div>
  <SiteFooter />
</template>

<style scoped>
.admin { display: grid; grid-template-columns: var(--w-menu) minmax(0, 1fr); width: 100%; max-width: var(--w-site); margin: 0 auto; flex: 1; }
/* No line between the menu and the content: space and the page background separate them */
.side { padding: var(--s5) var(--s4); }
.menu ul { list-style: none; margin: 0; padding: 0; }
.menu :deep(a) {
  display: flex;
  align-items: center;
  min-height: var(--target);
  padding: 0 var(--s3);
  border-radius: var(--radius);
  color: var(--ink);
  text-decoration: none;
}
.menu :deep(a:hover) { background: var(--surface); text-decoration: none; color: var(--ink); }
.menu :deep(a[aria-current='page']) { background: var(--primary-soft); color: var(--primary-text); font-weight: var(--fw-strong); }
.menu-toggle {
  display: none;
  align-items: center;
  gap: var(--s2);
  min-height: var(--target);
  padding: 0 var(--s3);
  font: inherit;
  font-weight: var(--fw-label);
  color: var(--ink);
  background: var(--surface);
  border: 0;
  border-radius: var(--radius);
  cursor: pointer;
}
.menu-toggle:hover { background: var(--sunk); }
.content { padding: var(--s5) var(--s5) var(--s7); min-width: 0; }

@media (max-width: 959px) {
  .admin { grid-template-columns: minmax(0, 1fr); align-content: start; } /* a short page must not stretch the rows */
  .side { padding-bottom: var(--s2); }
  .menu-toggle { display: inline-flex; }
  .menu { display: none; margin-top: var(--s2); }
  .menu.open { display: block; }
  .content { padding-inline: var(--s4); }
}
@media (max-width: 599px) {
  .side { padding-top: 0; }
  .content { padding-top: var(--s3); }
}
</style>
