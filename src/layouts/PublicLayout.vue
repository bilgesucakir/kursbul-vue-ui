<script setup lang="ts">
/** Frame of the public site: the shared header, content, footer. */
import SiteHeader from '@/components/SiteHeader.vue'
import SiteFooter from '@/components/SiteFooter.vue'
</script>

<template>
  <SiteHeader />

  <main id="main" tabindex="-1" class="site-main container">
    <slot />
  </main>

  <SiteFooter />
</template>

<style scoped>
.site-main { padding-block: var(--s6) var(--s7); width: 100%; }
</style>
