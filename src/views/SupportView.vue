<script setup lang="ts">
/**
 * Destek (/destek, /en/support): the most common questions in three parts (everyone, people looking for a course, people offering
 * courses) and, last, how to reach us. Public; the App Store's Support URL.
 * The address decides the language of the page, as on the legal texts.
 */
import { computed, watch, watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import { SUPPORT_EMAIL } from '@/constants'
import { lang as siteLang, t } from '@/i18n'
import { en } from '@/i18n/en'
import { tr } from '@/i18n/tr'

const props = defineProps<{ lang: 'tr' | 'en' }>()

const texts = computed(() => (props.lang === 'en' ? en.support : tr.support))
const other = computed(() =>
  props.lang === 'en' ? { path: '/destek', lang: 'tr', label: t.lang.trName } : { path: '/en/support', lang: 'en', label: t.lang.enName },
)

// TR / EN in the footer, pressed on this page, opens the page in that language
const router = useRouter()
watch(siteLang, (l) => {
  if (l !== props.lang) void router.replace(l === 'en' ? '/en/support' : '/destek')
})

watchEffect(() => {
  document.title = `${texts.value.title} · ${t.appName}`
})
</script>

<template>
  <div class="d3-theme d3-page" :lang="lang">
    <div class="band d3-band">
      <div class="wrap">
        <div class="col">
          <h1 data-test="support-title">{{ texts.title }}</h1>
          <p class="other-lang">
            <RouterLink :to="other.path" :hreflang="other.lang" :lang="other.lang" class="lang-link" data-test="support-other">{{ other.label }}</RouterLink>
          </p>
        </div>
      </div>
    </div>

    <div class="wrap body">
      <div class="col sheet">
        <section v-for="g in texts.groups" :key="g.key" :aria-labelledby="`support-${g.key}`" :data-test="`support-group-${g.key}`">
          <h2 :id="`support-${g.key}`">{{ g.title }}</h2>
          <details v-for="item in g.faq" :key="item.q" class="qa" data-test="support-question">
            <summary><span>{{ item.q }}</span><AppIcon name="chevron-down" /></summary>
            <p>{{ item.a }}</p>
          </details>
        </section>
        <section aria-labelledby="support-contact">
          <h2 id="support-contact">{{ texts.contactTitle }}</h2>
          <p>{{ texts.contactText }}</p>
          <p><a class="mail" :href="`mailto:${SUPPORT_EMAIL}`" data-test="support-mail">{{ SUPPORT_EMAIL }}</a></p>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Design 3.0, the same frame as the legal texts (LegalView): a navy band with the title, one reading card over it */
.d3-theme.d3-page { background: var(--d3-page); color: var(--d3-ink); padding-bottom: var(--gap-section); min-height: 100%; }
.wrap { max-width: var(--w-site); margin: 0 auto; padding-inline: var(--s4); }
.col { max-width: calc(70ch + var(--s6) * 2); margin-inline: auto; }
.band { position: relative; background: var(--d3-band); color: var(--d3-on-band); padding: var(--s6) 0 var(--d3-band-bottom-phone); }
.band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.band .wrap { position: relative; }
h1 { margin: 0; font-size: calc(var(--d3-fs-h1) * 0.62); font-weight: 800; letter-spacing: var(--d3-ls-h1); line-height: 1.05; color: var(--d3-on-band); }
.other-lang { margin: var(--s3) 0 0; font-size: var(--fs-small); }
.lang-link { color: var(--d3-on-band-soft); text-decoration: underline; text-underline-offset: 0.15em; }
.lang-link:hover { color: var(--d3-on-band); }
.lang-link:focus-visible { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); border-radius: var(--s1); }
.body { position: relative; margin-top: calc(-1 * var(--d3-overlap-phone)); }
.sheet { display: grid; gap: var(--s6); background: var(--d3-surface); border-radius: var(--d3-radius-card); padding: var(--s5) var(--s4) var(--s6); }
h2 { margin: 0 0 var(--s3); }
.sheet p { margin: 0 0 var(--s2); }
.mail { display: inline-flex; align-items: center; min-height: var(--target); font-weight: var(--fw-strong); color: var(--d3-link); }
.qa + .qa { border-top: 1px solid var(--field); }
summary { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); min-height: var(--target); padding-block: var(--s2); font-weight: var(--fw-strong); cursor: pointer; list-style: none; }
summary::-webkit-details-marker { display: none; }
summary:hover span { text-decoration: underline; text-underline-offset: 0.15em; }
summary:focus-visible { outline: var(--ring) solid var(--focus); outline-offset: var(--ring-offset); border-radius: var(--s1); }
summary :deep(.icon) { flex: none; color: var(--muted); }
.qa[open] summary :deep(.icon) { rotate: 180deg; }
.qa p { margin: 0 0 var(--s4); }

@media (min-width: 960px) {
  .band { padding-bottom: var(--d3-band-bottom); }
  .body { margin-top: calc(-1 * var(--d3-overlap)); }
  .sheet { padding: var(--s7); }
}
@media (max-width: 599px) {
  h1 { font-size: calc(var(--d3-fs-h1-phone) * 0.8); }
}
</style>
