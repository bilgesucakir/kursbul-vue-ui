<script setup lang="ts">
/** Narrow card frame for login, register and the other sign-in pages. */
import LanguageSwitch from '@/components/LanguageSwitch.vue'
import { t } from '@/i18n'
</script>

<template>
  <header class="site-header">
    <RouterLink to="/" class="brand">{{ t.brand }}</RouterLink>
  </header>
  <main id="main" tabindex="-1" class="site-main">
    <slot />
  </main>
  <div class="site-lang"><LanguageSwitch /></div>
</template>

<style scoped>
.site-header { padding: var(--s3) var(--s5); border-bottom: 1px solid var(--line); }
.brand { text-decoration: none; }
.site-main { padding: var(--s5) var(--s4) var(--s5); }
.site-lang { display: flex; justify-content: center; padding-bottom: var(--s6); }
</style>
