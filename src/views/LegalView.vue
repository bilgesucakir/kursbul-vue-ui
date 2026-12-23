<script setup lang="ts">
/** One legal text. The address decides the language of the text; the rest of the page follows the interface language. */
import { computed, onMounted, ref, watch, watchEffect } from 'vue'
import LegalText from '@/components/LegalText.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { t } from '@/i18n'
import { docByFile, type LegalLang } from '@/legal/legalDocs'
import { legalLinks } from '@/legal/legalLinks'
import { inlineText, parseMarkdown, type Block } from '@/legal/markdown'

const props = defineProps<{ file: string; lang: LegalLang }>()

// Lazy: each text is its own chunk, loaded when its page opens.
const sources = import.meta.glob('../legal/texts/*/*.md', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>

const doc = computed(() => docByFile(props.file))
const blocks = ref<Block[]>([])
const state = ref<'loading' | 'ready' | 'error'>('loading')

async function load() {
  state.value = 'loading'
  try {
    const loader = sources[`../legal/texts/${props.lang}/${props.file}`]
    if (!loader) throw new Error('unknown text')
    blocks.value = parseMarkdown(await loader())
    state.value = 'ready'
  } catch {
    state.value = 'error'
  }
}

const version = computed(() => {
  const v = legalLinks.state.versions
  return v && doc.value ? v[doc.value.versionKey].version : undefined
})

const otherDoc = computed(() => (doc.value ? docByFile(doc.value.otherFile) : undefined))

const heading = computed(() => {
  const h = blocks.value.find((b) => b.type === 'heading' && b.level === 1)
  return h && h.type === 'heading' ? inlineText(h.children) : ''
})
watchEffect(() => {
  document.title = heading.value ? `${heading.value} · Kursbul` : t.siteTitle
})

// Switching to the other language keeps this component: load the new text.
watch(() => props.file, () => void load())

onMounted(() => {
  void load()
  void legalLinks.load()
})
</script>

<template>
  <div class="d3-theme d3-page">
    <div class="band d3-band">
      <div class="wrap">
        <div class="col">
          <h1 v-if="heading" data-test="legal-title">{{ heading }}</h1>
          <p v-if="otherDoc" class="other-lang">
            <RouterLink :to="otherDoc.path" :hreflang="otherDoc.lang" :lang="otherDoc.lang" class="lang-link">{{ otherDoc.lang === 'en' ? t.legal.englishVersion : t.legal.turkishVersion }}</RouterLink>
          </p>
        </div>
      </div>
    </div>

    <div class="wrap body">
      <section class="legal-page col">
        <LegalText v-if="state === 'ready'" :blocks="blocks" :version="version" :lang="lang" hide-title />
        <SkeletonRows v-else-if="state === 'loading'" :rows="6" />
        <ErrorState v-else :message="t.legal.loadError" @retry="load" />
      </section>
    </div>
  </div>
</template>

<style scoped>
/* Design 3.0, serious: a navy band with the title, one white reading card (about 70 characters wide) over it. No court lines, one blue accent. */
.d3-theme.d3-page { background: var(--d3-page); color: var(--d3-ink); padding-bottom: var(--gap-section); min-height: 100%; }
.wrap { max-width: var(--w-site); margin: 0 auto; padding-inline: var(--s4); }
.col { max-width: calc(70ch + var(--s6) * 2); margin-inline: auto; }
.band { position: relative; background: var(--d3-band); color: var(--d3-on-band); padding: var(--s6) 0 var(--d3-band-bottom-phone); }
.band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.band .wrap { position: relative; }
h1 { margin: 0; font-size: calc(var(--d3-fs-h1) * 0.62); font-weight: 800; letter-spacing: var(--d3-ls-h1); line-height: 1.05; color: var(--d3-on-band); overflow-wrap: anywhere; }
.other-lang { margin: var(--s3) 0 0; font-size: var(--fs-small); }
.lang-link { color: var(--d3-on-band-soft); text-decoration: underline; text-underline-offset: 0.15em; }
.lang-link:hover { color: var(--d3-on-band); }
.lang-link:focus-visible { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); border-radius: var(--s1); }
.body { position: relative; margin-top: calc(-1 * var(--d3-overlap-phone)); }
.legal-page { background: var(--d3-surface); border-radius: var(--d3-radius-card); padding: var(--s5) var(--s4) var(--s6); }

@media (min-width: 960px) {
  .band { padding-bottom: var(--d3-band-bottom); }
  .body { margin-top: calc(-1 * var(--d3-overlap)); }
  .legal-page { padding: var(--s7) var(--s7) var(--s7); }
}
@media (max-width: 599px) {
  h1 { font-size: calc(var(--d3-fs-h1-phone) * 0.8); }
}
</style>
