<script setup lang="ts">
/** The site footer: legal links, ©, Kurumlar için, Destek and, for a signed-out visitor, the TR/EN switch. On every page (public, panel, admin).
 *  A signed-in person sets the language (and the theme) in Profilim, Görünüm, so the switch is not shown to them (owner, 2026-12-18). */
import { computed, onMounted } from 'vue'
import LanguageSwitch from '@/components/LanguageSwitch.vue'
import { session } from '@/auth/session'
import { lang, t } from '@/i18n'
import { legalLinks, safeUrl, sitePath } from '@/legal/legalLinks'

const legal = computed(() => {
  const v = legalLinks.state.versions
  if (!v) return []
  // Our own texts open as a page of this site (works on localhost too); anything else stays a full https link
  const pick = (text: { urlTr: string; urlEn: string }) => {
    const url = lang.value === 'en' ? text.urlEn : text.urlTr
    return sitePath(url) ?? safeUrl(url)
  }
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
  <footer class="site-footer">
    <div class="container footer-inner">
      <ul v-if="legal.length" class="footer-links" :aria-label="t.footer.legal">
        <li v-for="l in legal" :key="l.label"><RouterLink v-if="l.href.startsWith('/')" :to="l.href">{{ l.label }}</RouterLink><a v-else :href="l.href">{{ l.label }}</a></li>
      </ul>
      <p class="footer-line">
        <span>{{ t.footer.rights }}</span>
        <RouterLink to="/kurumlar-icin" data-test="footer-providers">{{ t.landing.providers.link }}</RouterLink>
        <!-- the support address is on the Destek page only (owner, 2026-12-28) -->
        <RouterLink :to="lang === 'en' ? '/en/support' : '/destek'" data-test="footer-support">{{ t.support.link }}</RouterLink>
        <LanguageSwitch v-if="!session.isAuthenticated.value" data-test="footer-lang" />
      </p>
    </div>
  </footer>
</template>

<style scoped>
/* A hairline above the footer (1px, in the field colour), no coloured band: it must not outweigh the header */
.site-footer { border-top: 1px solid var(--field); padding-block: var(--s3); color: var(--muted); }
/* One line: legal links on the left, © and our own links on the right; wraps on narrow screens */
.footer-inner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2) var(--s5); }
.footer-links { display: flex; flex-wrap: wrap; gap: var(--s1) var(--s5); list-style: none; margin: 0; padding: 0; }
.footer-links a, .footer-line a { display: inline-flex; align-items: center; min-height: var(--target); }
.footer-line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s1) var(--s5); margin: 0; }
/* Phones: the three legal links share one row, in the small tag size with tight gaps */
@media (max-width: 599px) {
  /* phones: ©, the links and the switch share one row */
  .footer-line { width: 100%; flex-wrap: nowrap; justify-content: space-between; gap: var(--s3); }
  .footer-links { flex-wrap: nowrap; justify-content: space-between; width: 100%; gap: var(--s1) var(--s3); font-size: var(--fs-tag); }
  .footer-inner { gap: var(--s1) var(--s3); }
}
</style>
