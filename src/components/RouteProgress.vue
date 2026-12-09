<script setup lang="ts">
/** A thin bar at the top while a page is loading. It waits a moment first, so quick changes do not flash. */
import { navigating } from '@/router'
import { t } from '@/i18n'
</script>

<template>
  <div v-if="navigating" class="progress" role="progressbar" :aria-label="t.a11y.routeLoading">
    <div class="progress-bar" />
  </div>
</template>

<style scoped>
.progress { position: fixed; inset: 0 0 auto 0; height: var(--bar); z-index: 20; overflow: hidden; opacity: 0; animation: show 0s 0.2s forwards; }
.progress-bar { height: 100%; width: 40%; background: var(--primary); border-radius: var(--radius-pill); }
@keyframes show { to { opacity: 1; } }
@media (prefers-reduced-motion: no-preference) {
  .progress-bar { animation: slide 1.1s ease-in-out infinite; }
}
@keyframes slide { from { transform: translateX(-100%); } to { transform: translateX(250%); } }
</style>
