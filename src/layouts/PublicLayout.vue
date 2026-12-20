<script setup lang="ts">
/** Frame of the public site: the shared header, content, footer. */
import { useRoute } from 'vue-router'
import SiteHeader from '@/components/SiteHeader.vue'
import SiteFooter from '@/components/SiteFooter.vue'

const route = useRoute()
</script>

<template>
  <SiteHeader />

  <!-- Design 3.0 pages (route meta design3) run full width: they draw their own band and column -->
  <main id="main" tabindex="-1" :class="route.meta.design3 ? 'd3-main' : 'site-main container'">
    <slot />
  </main>

  <SiteFooter />
</template>

<style scoped>
.site-main { padding-block: var(--s6) var(--s7); width: 100%; }
.d3-main { width: 100%; padding-bottom: var(--s7); }
</style>
