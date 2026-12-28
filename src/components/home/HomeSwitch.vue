<script setup lang="ts">
/** "Kurs arıyorum / Kurs veriyorum": two links between the home page and /kurumlar-icin, each with its own address. */
import { t } from '@/i18n'
</script>

<template>
  <nav class="switch" :aria-label="t.landing.switch.label" data-test="home-switch">
    <RouterLink to="/" exact-active-class="on">{{ t.landing.switch.user }}</RouterLink>
    <RouterLink to="/kurumlar-icin" exact-active-class="on">{{ t.landing.switch.provider }}</RouterLink>
  </nav>
</template>

<style scoped>
.switch { display: flex; width: fit-content; max-width: 100%; gap: var(--s1); padding: var(--s1); border-radius: var(--radius-pill); background: var(--d3-glass-strong); }
a { display: inline-flex; align-items: center; justify-content: center; min-height: var(--target); padding: 0 var(--s5); border-radius: var(--radius-pill); color: var(--d3-on-band); font-weight: 800; text-decoration: none; text-align: center; }
a:hover { background: var(--d3-glass-hover); color: var(--d3-on-band); }
a.on { background: var(--d3-on-band); color: var(--d3-band); }
a:focus-visible { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); }
@media (max-width: 599px) {
  .switch { width: 100%; }
  a { flex: 1 1 0; padding: 0 var(--s2); }
}
</style>
