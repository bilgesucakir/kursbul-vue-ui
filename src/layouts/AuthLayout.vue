<script setup lang="ts">
/** Narrow card frame for login, register and the other sign-in pages. */
import LanguageSwitch from '@/components/LanguageSwitch.vue'
import { t } from '@/i18n'
</script>

<template>
  <header class="site-header">
    <RouterLink to="/" class="brand" :aria-label="t.brand">{{ t.brand.slice(0, -3) }}<span class="brand-accent">{{ t.brand.slice(-3) }}</span></RouterLink>
    <LanguageSwitch />
  </header>
  <main id="main" tabindex="-1" class="site-main">
    <slot />
  </main>
</template>

<style scoped>
.site-header {
  /* width: the page is a flex column (main.css), where auto margins would shrink the header to its content */
  width: 100%;
  max-width: var(--w-site);
  margin: 0 auto;
  padding: var(--s3) var(--s4);
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.brand { text-decoration: none; min-height: var(--target); display: inline-flex; align-items: center; }
.brand:hover { text-decoration: none; color: var(--ink); }
.site-main { padding: var(--s6) var(--s4) var(--s7); }
</style>
