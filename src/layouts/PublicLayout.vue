<script setup lang="ts">
/** Frame of the public site: the shared header, content, footer. */
import { computed, onMounted } from 'vue'
import SiteHeader from '@/components/SiteHeader.vue'
import LanguageSwitch from '@/components/LanguageSwitch.vue'
import { SUPPORT_EMAIL } from '@/constants'
import { lang, t } from '@/i18n'
import { legalLinks, safeUrl } from '@/legal/legalLinks'

const legal = computed(() => {
  const v = legalLinks.state.versions
  if (!v) return []
  const pick = (text: { urlTr: string; urlEn: string }) => safeUrl(lang.value === 'en' ? text.urlEn : text.urlTr)
  return [
    { label: t.footer.terms, href: pick(v.terms) },
    { label: t.footer.privacy, href: pick(v.privacy) },
    { label: t.footer.cookies, href: pick(v.cookies) },
  ].filter((l): l is { label: string; href: string } => l.href !== null)
})

onMounted(() => {
  void legalLinks.load()
})
</script>

<template>
  <SiteHeader />

  <main id="main" tabindex="-1" class="site-main container">
    <slot />
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <ul v-if="legal.length" class="footer-links" :aria-label="t.footer.legal">
        <li v-for="l in legal" :key="l.label"><a :href="l.href">{{ l.label }}</a></li>
      </ul>
      <p class="footer-line">
        <span>{{ t.footer.rights }}</span>
        <span>{{ t.footer.support }} <a :href="`mailto:${SUPPORT_EMAIL}`">{{ SUPPORT_EMAIL }}</a></span>
        <LanguageSwitch />
      </p>
    </div>
  </footer>
</template>

<style scoped>
.site-main { padding-block: var(--s6) var(--s7); width: 100%; }
/* A hairline above the footer (1px, in the field colour), no coloured band: it must not outweigh the header */
.site-footer { border-top: 1px solid var(--field); padding-block: var(--s3); color: var(--muted); }
/* One line: legal links on the left, © and support on the right; wraps on narrow screens */
.footer-inner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2) var(--s5); }
.footer-links { display: flex; flex-wrap: wrap; gap: var(--s1) var(--s5); list-style: none; margin: 0; padding: 0; }
.footer-links a, .footer-line a { display: inline-flex; align-items: center; min-height: var(--target); }
.footer-line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s1) var(--s5); margin: 0; }
</style>
