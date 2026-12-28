<script setup lang="ts">
/** The App Store and Google Play buttons. Until an app is in its store (no address yet) its button is only text, not a link (owner, 2026-12-28). */
import { computed } from 'vue'
import { t } from '@/i18n'
import { safeUrl } from '@/legal/legalLinks'

const props = defineProps<{ appStore: string; googlePlay: string; /** On the page colour instead of a coloured card */ onPage?: boolean }>()

const stores = computed(() => [
  { key: 'app-store', label: t.landing.apps.appStore, href: safeUrl(props.appStore) },
  { key: 'google-play', label: t.landing.apps.googlePlay, href: safeUrl(props.googlePlay) },
])
</script>

<template>
  <div :class="['stores', { 'on-page': onPage }]">
    <template v-for="s in stores" :key="s.key">
      <a v-if="s.href" :href="s.href" class="store" rel="noopener" :data-test="`home-${s.key}`">{{ s.label }}</a>
      <span v-else class="store" :data-test="`home-${s.key}`">{{ s.label }}</span>
    </template>
  </div>
</template>

<style scoped>
.stores { display: flex; flex-wrap: wrap; gap: var(--s3); margin-top: var(--s5); }
.store { display: inline-flex; align-items: center; justify-content: center; min-height: var(--d3-h-field); padding: 0 var(--s6); border-radius: var(--radius-pill); background: var(--d3-on-type); color: var(--d3-on-band); font-weight: 800; text-decoration: none; }
a.store:hover { color: var(--d3-on-band); text-decoration: underline; }
.store:focus-visible { outline: var(--ring) solid var(--d3-on-type); outline-offset: var(--ring-offset); }
.on-page .store, .on-page a.store:hover { background: var(--d3-action-soft); color: var(--d3-link); }
.on-page .store:focus-visible { outline-color: var(--focus); }
@media (max-width: 599px) {
  .store { flex: 1 1 100%; }
}
</style>
