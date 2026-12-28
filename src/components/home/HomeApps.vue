<script setup lang="ts">
/** The phone apps card on the home page. */
import StoreLinks from '@/components/home/StoreLinks.vue'
import { t } from '@/i18n'

defineProps<{ appStore: string; googlePlay: string }>()
</script>

<template>
  <section class="apps" aria-labelledby="home-apps-title" data-test="home-apps">
    <div class="box">
      <h2 id="home-apps-title">{{ t.landing.apps.title }}</h2>
      <p>{{ t.landing.apps.text }}</p>
      <StoreLinks :app-store="appStore" :google-play="googlePlay" />
    </div>
  </section>
</template>

<style scoped>
/* One coloured card in the page's frame, like the blocks of "Kursbul ile neler yapabilirsiniz?" */
.apps { max-width: var(--w-site); margin: 0 auto; padding: calc(var(--s7) * 1.5) var(--s4) 0; }
.box { padding: var(--s7); border-radius: var(--d3-radius-card); background: var(--d3-type-education); color: var(--d3-on-type); }
h2 { margin: 0; font-size: var(--d3-fs-home-h2); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 1.05; }
p { margin: var(--s3) 0 0; max-width: var(--d3-w-home-text); font-size: var(--d3-fs-home-lead); }
@media (max-width: 599px) {
  .apps { padding-top: var(--s7); }
  .box { padding: var(--s5); }
  h2 { font-size: var(--d3-fs-home-h2-phone); }
}
</style>
