<script setup lang="ts">
/**
 * Design 3.0 frame of every sign-in page (login, register, forgot password, social sign-up, verify email, two-factor):
 * the navy band with the wordmark and a short line on what Kursbul does, centred; then one surface card that rises over the band,
 * with the page title centred at its top (and, where a page needs it, one short line under the title; not on login / register).
 * The form goes in the default slot; the form's own classes (.field, .btn, .links) come from the shared styles.
 */
import CourtLines from '@/components/ui/CourtLines.vue'
import { t } from '@/i18n'

defineProps<{ title: string; lead?: string }>()
</script>

<template>
  <div class="d3-theme d3-page">
    <div class="band d3-band">
      <CourtLines class="court" />
      <div class="col head">
        <RouterLink to="/" class="brand" :aria-label="t.brand" data-test="auth-wordmark">{{ t.brand.slice(0, -3) }}<span class="brand-accent">{{ t.brand.slice(-3) }}</span></RouterLink>
        <p class="pitch" data-test="auth-pitch">{{ t.authLead.pitch }}</p>
      </div>
    </div>
    <div class="col body">
      <section class="sheet" data-test="auth-card">
        <h1>{{ title }}</h1>
        <p v-if="lead" class="lead" data-test="auth-lead">{{ lead }}</p>
        <slot />
      </section>
    </div>
  </div>
</template>

<style scoped>
.d3-page { background: var(--d3-page); color: var(--ink); padding-bottom: var(--s6); }
.col { max-width: var(--d3-w-auth); margin: 0 auto; padding-inline: var(--s4); }
.band { position: relative; overflow: hidden; background: var(--d3-band); color: var(--d3-on-band); padding: var(--s5) 0 var(--d3-band-bottom-phone); }
.band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.court { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.08; pointer-events: none; color: var(--d3-on-band); }
.head { position: relative; display: flex; flex-direction: column; align-items: center; text-align: center; }
.band :deep(a:focus-visible) { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); }
.brand { display: inline-flex; align-items: center; min-height: var(--target); margin-bottom: var(--s3); font-size: var(--d3-brand-auth-phone); font-weight: 900; line-height: 1; letter-spacing: var(--d3-ls-h1); color: var(--d3-on-band); text-decoration: none; }
.brand:hover { color: var(--d3-on-band); text-decoration: none; }
.brand-accent { color: var(--d3-type-education); }
/* Justified (owner, 2026-12-20): both edges straight, the last line centred */
.pitch { align-self: stretch; margin: 0; font-size: var(--d3-fs-lead); color: var(--d3-on-band-soft); text-align: justify; text-align-last: center; hyphens: none; }
/* The page title sits centred at the top of the card */
.sheet > h1 { margin: 0 0 var(--s5); text-align: center; font-size: var(--d3-fs-h2); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 1.1; color: var(--ink); }
.sheet > h1:has(+ .lead) { margin-bottom: var(--s2); }
.sheet > .lead { margin: 0 0 var(--s5); text-align: center; color: var(--muted); text-wrap: balance; }

.body { position: relative; margin-top: calc(-1 * var(--d3-overlap-phone)); }
.sheet { min-width: 0; padding: var(--s5); border-radius: var(--d3-radius-card); background: var(--surface); }
.sheet > :deep(.page-message) { margin-bottom: var(--s4); }

/* Controls inside the card: full width, pill shaped, the primary button tall and blue */
.sheet :deep(.field > input), .sheet :deep(.field input:not([type='checkbox']):not([type='radio'])), .sheet :deep(.field > select), .sheet :deep(.field select) { width: 100%; }
.sheet :deep(.btn.block) { min-height: var(--d3-h-field); border-radius: var(--radius-pill); font-weight: 800; }
.sheet :deep(.btn.secondary), .sheet :deep(.btn.quiet) { font-weight: 800; }
/* Buttons stacked under a form (Doğrula, Tekrar gönder, Çıkış yap) keep a gap between them */
.sheet :deep(form + .btn.block), .sheet :deep(.btn.block + .btn.block) { margin-top: var(--s3); }
.sheet :deep(.btn-apple), .sheet :deep(.social-google) { max-width: none; border-radius: var(--radius-pill); }
.sheet :deep(.social-google) { display: flex; justify-content: center; }
/* The Apple button is the twin of Google's (owner, 2026-12-20): same 40px height, pill, 14px medium text */
.sheet :deep(.btn-apple) { height: var(--h-social); min-height: 0; font-size: var(--fs-social); font-weight: 500; }
.sheet :deep(.links) { justify-content: center; gap: var(--s2) var(--s4); margin-top: var(--s5); font-size: var(--fs-text); }
.sheet :deep(.links a) { color: var(--d3-link); font-weight: 800; }
.sheet :deep(.divider) { margin: var(--s5) 0; }
.sheet :deep(.code-input) { font-weight: 900; }

@media (min-width: 960px) {
  .band { padding-top: var(--s6); padding-bottom: var(--d3-band-bottom); }
  .brand { font-size: var(--d3-brand-auth); }
  .body { margin-top: calc(-1 * var(--d3-overlap)); }
}
@media (max-width: 599px) {
  .sheet { padding: var(--s4); }
}
</style>
