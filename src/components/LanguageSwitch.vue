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
/* Plain small words in the header: the active language on a surface, the other one quiet. No borders. */
.lang { display: inline-flex; gap: var(--s1); }
button {
  min-width: var(--target);
  min-height: var(--target);
  padding: 0 var(--s2);
  font: inherit;
  font-size: var(--fs-small);
  font-weight: var(--fw-label);
  color: var(--muted);
  background: transparent;
  border: 0;
  border-radius: var(--radius);
  cursor: pointer;
}
button:hover { color: var(--ink); background: var(--sunk); }
button[aria-pressed='true'] { color: var(--ink); background: var(--surface); }
</style>
