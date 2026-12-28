<script setup lang="ts">
/**
 * The two consents of sign-up and of new legal texts, never pre-ticked. The name of each text inside its sentence is the link to it (owner,
 * 2026-12-28), as in ConsentBox; it opens in a new tab, so the form and the ticks stay.
 */
import { computed } from 'vue'
import { lang, t } from '@/i18n'
import { legalDocs } from '@/legal/legalDocs'

const terms = defineModel<boolean>('terms', { required: true })
const privacy = defineModel<boolean>('privacy', { required: true })

function sentence(key: 'terms' | 'privacy', text: string, name: string) {
  const at = text.indexOf(name)
  return { before: text.slice(0, at), name, after: text.slice(at + name.length), path: legalDocs.find((d) => d.versionKey === key && d.lang === lang.value)?.path ?? '/' }
}
const termsText = computed(() => sentence('terms', t.register.acceptTerms, t.register.acceptTermsLink))
const privacyText = computed(() => sentence('privacy', t.register.acceptPrivacy, t.register.acceptPrivacyLink))
</script>

<template>
  <label class="check">
    <input v-model="terms" type="checkbox" required />
    <span>{{ termsText.before }}<a :href="termsText.path" target="_blank" rel="noopener noreferrer" data-test="text-terms">{{ termsText.name }}</a>{{ termsText.after }}</span>
  </label>
  <label class="check">
    <input v-model="privacy" type="checkbox" required />
    <span>{{ privacyText.before }}<a :href="privacyText.path" target="_blank" rel="noopener noreferrer" data-test="text-privacy">{{ privacyText.name }}</a>{{ privacyText.after }}</span>
  </label>
</template>

<style scoped>
a { color: var(--primary-text); font-weight: var(--fw-label); }
</style>
