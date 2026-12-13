<script setup lang="ts">
/**
 * Frame of the sign-in pages (login, register, forgot password, social sign-up): a big two-colour wordmark and one
 * sentence on what Kursbul is, then the card. The footer holds the language switch (these pages have no header).
 */
import LanguageSwitch from '@/components/LanguageSwitch.vue'
import { t } from '@/i18n'
</script>

<template>
  <main id="main" tabindex="-1" class="site-main">
    <div class="intro">
      <RouterLink to="/" class="brand wordmark" :aria-label="t.brand" data-test="auth-wordmark">{{ t.brand.slice(0, -3) }}<span class="brand-accent">{{ t.brand.slice(-3) }}</span></RouterLink>
      <p class="purpose" data-test="auth-purpose">{{ t.authPurpose }}</p>
    </div>
    <slot />
  </main>
  <footer class="auth-footer">
    <LanguageSwitch />
  </footer>
</template>

<style scoped>
.site-main { padding: var(--s6) var(--s4) var(--s5); }
.intro { max-width: var(--w-auth); margin: 0 auto var(--s5); text-align: center; }
.wordmark { display: inline-block; font-size: calc(var(--fs-display) * 1.6); line-height: 1.1; text-decoration: none; }
.wordmark:hover { text-decoration: none; color: var(--ink); }
.purpose { margin: var(--s2) 0 0; color: var(--muted); text-wrap: balance; }
.auth-footer { display: flex; justify-content: center; padding: var(--s3) var(--s4) var(--s5); }
</style>
