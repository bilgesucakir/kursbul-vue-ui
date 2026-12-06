<script setup lang="ts">
import { lang, setLang, t } from '@/i18n'
import type { Lang } from '@/i18n'

const options: Lang[] = ['tr', 'en']
</script>

<template>
  <div class="lang" role="group" :aria-label="t.lang.label">
    <button
      v-for="l in options"
      :key="l"
      type="button"
      :lang="l"
      :aria-pressed="lang === l"
      :aria-label="l === 'tr' ? t.lang.trName : t.lang.enName"
      @click="setLang(l)"
    >
      {{ l === 'tr' ? t.lang.tr : t.lang.en }}
    </button>
  </div>
</template>

<style scoped>
.lang { display: inline-flex; gap: var(--s1); }
button {
  min-width: var(--target);
  min-height: var(--target);
  font: inherit;
  color: var(--primary);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius);
  cursor: pointer;
}
button:hover { background: var(--primary-soft); }
button[aria-pressed='true'] { border-color: var(--primary); font-weight: 700; }
</style>
