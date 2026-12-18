<script setup lang="ts">
/**
 * Pattern "Filter group" (DESIGN.md 5): a closed line with the group's name and, at its right, the current choice ("Spor, Müzik", or "Fark etmez");
 * it opens in place. A native <details>, so the keyboard and screen readers work without script. The look is in main.css (`.fgroup`).
 * `single`: the one fieldset inside repeats the name in its legend, so that legend is hidden (it stays for screen readers).
 * Used by: Kurs ara (the filter panel), Öğrenciler (Kurs, Kaynak).
 */
import { t } from '@/i18n'

withDefaults(defineProps<{ name: string; value?: string; open?: boolean; single?: boolean }>(), { value: '', open: false, single: false })
</script>

<template>
  <details :class="['fgroup', { single }]" :open="open">
    <summary>
      <span class="fg-name">{{ name }}</span>
      <span :class="['fg-value', { set: !!value }]">{{ value || t.filterUi.any }}</span>
    </summary>
    <div class="fg-body"><slot /></div>
  </details>
</template>
