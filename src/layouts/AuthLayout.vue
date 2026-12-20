<script setup lang="ts">
/**
 * Frame of the sign-in pages (login, register, forgot password, social sign-up). Design 3.0 pages (route meta design3, all
 * of them now) run full width and draw their own navy band with the wordmark (components/AuthFrame.vue); a page without
 * the flag keeps the old centred wordmark and sentence. The footer holds the language switch (these pages have no header).
 */
import { useRoute } from 'vue-router'
import LanguageSwitch from '@/components/LanguageSwitch.vue'
import { t } from '@/i18n'

const route = useRoute()
</script>

<template>
  <div :class="{ 'd3-theme d3-shell': route.meta.design3 }">
    <main id="main" tabindex="-1" :class="route.meta.design3 ? 'd3-main' : 'site-main'">
      <div v-if="!route.meta.design3" class="intro">
        <RouterLink to="/" class="brand wordmark" :aria-label="t.brand" data-test="auth-wordmark">{{ t.brand.slice(0, -3) }}<span class="brand-accent">{{ t.brand.slice(-3) }}</span></RouterLink>
        <p class="purpose" data-test="auth-purpose">{{ t.authPurpose }}</p>
      </div>
      <slot />
    </main>
    <footer class="auth-footer">
      <LanguageSwitch />
    </footer>
  </div>
</template>

<style scoped>
.site-main { padding: var(--s6) var(--s4) var(--s5); }
.d3-main { width: 100%; }
.d3-shell { min-height: 100dvh; background: var(--d3-page); }
.intro { max-width: var(--w-auth); margin: 0 auto var(--s5); text-align: center; }
.wordmark { display: inline-block; font-size: calc(var(--fs-display) * 1.6); line-height: 1.1; text-decoration: none; }
.wordmark:hover { text-decoration: none; color: var(--ink); }
.purpose { margin: var(--s2) 0 0; color: var(--muted); text-wrap: balance; }
.auth-footer { display: flex; justify-content: center; padding: var(--s3) var(--s4) var(--s5); }
</style>
