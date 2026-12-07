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
  document.title = heading.value ? `${heading.value} · Kursbul` : 'Kursbul'
})

// Switching to the other language keeps this component: load the new text.
watch(() => props.file, () => void load())

onMounted(() => {
  void load()
  void legalLinks.load()
})
</script>

<template>
  <section class="legal-page">
    <p v-if="otherDoc" class="other-lang">
      <RouterLink :to="otherDoc.path" :hreflang="otherDoc.lang" :lang="otherDoc.lang">{{ otherDoc.lang === 'en' ? t.legal.englishVersion : t.legal.turkishVersion }}</RouterLink>
    </p>
    <LegalText v-if="state === 'ready'" :blocks="blocks" :version="version" :lang="lang" />
    <SkeletonRows v-else-if="state === 'loading'" :rows="6" />
    <ErrorState v-else :message="t.legal.loadError" @retry="load" />
  </section>
</template>

<style scoped>
.other-lang { margin: 0 0 var(--s4); }
.other-lang a { display: inline-flex; align-items: center; min-height: var(--target); }
</style>
