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
.appearance { display: grid; gap: var(--s4); }
.choice { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s4); }
.label { flex: 0 0 var(--w-label-s); font-weight: var(--fw-label); }
</style>
