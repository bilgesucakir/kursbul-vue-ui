<script setup lang="ts">
/**
 * Profilim, Görünüm: the language (Türkçe / English) and the theme (Cihaz / Koyu / Açık), each a segmented choice. Both apply at once and are kept
 * on this device. A signed-in person sets them here; the footer's TR / EN switch is only for signed-out visitors. Same for every account type.
 */
import { lang, setLang, t } from '@/i18n'
import type { Lang } from '@/i18n'
import { setTheme, theme, THEME_CHOICES } from '@/theme'
import type { ThemeChoice } from '@/theme'

const languages: Lang[] = ['tr', 'en']
const themeLabel = (c: ThemeChoice): string => (c === 'device' ? t.appearance.themeDevice : c === 'dark' ? t.appearance.themeDark : t.appearance.themeLight)
</script>

<template>
  <section aria-labelledby="appearance-title" class="panel">
    <h2 id="appearance-title">{{ t.appearance.title }}</h2>
    <div class="surface appearance">
      <div class="choice" role="group" aria-labelledby="appearance-lang">
        <span id="appearance-lang" class="label">{{ t.appearance.language }}</span>
        <div class="seg">
          <button v-for="l in languages" :key="l" type="button" :lang="l" :aria-pressed="lang === l" :data-test="`lang-${l}`" @click="setLang(l)">
            {{ l === 'tr' ? t.lang.trName : t.lang.enName }}
          </button>
        </div>
      </div>
      <div class="choice" role="group" aria-labelledby="appearance-theme">
        <span id="appearance-theme" class="label">{{ t.appearance.theme }}</span>
        <div class="seg">
          <button v-for="c in THEME_CHOICES" :key="c" type="button" :aria-pressed="theme === c" :data-test="`theme-${c}`" @click="setTheme(c)">
            {{ themeLabel(c) }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* two rows (Dil, then Tema); in each the label is at the left and its switch right after it, the switches on one vertical line (also on phones) */
.appearance { display: grid; gap: var(--s4); }
.choice { display: grid; grid-template-columns: var(--d3-w-appearance-label) minmax(0, 1fr); align-items: center; gap: var(--s3); }
.label { font-weight: 800; }
/* ONE rounded track per setting (as Yaklaşan / Geçmiş on Kurs alanı): the chosen option is filled blue */
.seg { display: inline-flex; justify-self: start; max-width: 100%; gap: 0; padding: var(--s1); border-radius: var(--radius-pill); background: var(--field); }
.seg button { min-height: var(--s6); padding: 0 var(--s4); border-radius: var(--radius-pill); background: transparent; color: var(--muted); font-size: var(--fs-small); font-weight: 700; }
.seg button:hover { background: var(--field-hover); color: var(--ink); }
.seg button[aria-pressed='true'] { background: var(--d3-action); color: var(--d3-on-action); }
@media (max-width: 599px) {
  .choice { gap: var(--s2); }
  .seg button { padding: 0 var(--s3); }
}
</style>
