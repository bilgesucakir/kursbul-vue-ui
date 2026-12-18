<script setup lang="ts">
/**
 * A short list of horizontal bars. Every row names its number in text, so it reads without colour; a row the API hid
 * (fewer than 5 people) shows the words instead of a bar. Thin bars, one blue on a grey track.
 */
import { computed } from 'vue'
import { barWidths } from '@/stats/distribution'
import type { BarRow } from '@/stats/distribution'
import { formatCount } from '@/stats/format'
import { t } from '@/i18n'

const props = defineProps<{ rows: BarRow[]; label: string }>()
const widths = computed(() => barWidths(props.rows))
</script>

<template>
  <ul class="bars" :aria-label="label" data-test="bars">
    <li v-for="(r, i) in rows" :key="r.key" data-test="bar-row">
      <span class="name">{{ r.label }}</span>
      <span v-if="r.hidden" class="hidden-note" data-test="bar-hidden">{{ t.stats.notEnough }}</span>
      <template v-else>
        <span class="track" aria-hidden="true"><span class="fill" :style="{ width: `${widths[i]}%` }" /></span>
        <span class="num" data-test="bar-value">{{ formatCount(r.value ?? 0) }}</span>
      </template>
    </li>
  </ul>
</template>

<style scoped>
.bars { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s3); }
li { display: grid; grid-template-columns: minmax(var(--w-day), var(--w-bar-label)) 1fr var(--w-bar-value); align-items: center; gap: var(--s3); }
.name { overflow-wrap: anywhere; }
.track { height: var(--h-track); background: var(--field); border-radius: var(--radius-pill); overflow: hidden; }
.fill { display: block; height: 100%; background: var(--primary); border-radius: var(--radius-pill); }
.num { text-align: end; font-variant-numeric: tabular-nums; font-weight: var(--fw-label); }
.hidden-note { grid-column: 2 / 4; color: var(--muted); font-size: var(--fs-small); }
@media (max-width: 599px) {
  li { grid-template-columns: 1fr var(--w-bar-value); }
  .track { grid-column: 1 / 3; grid-row: 2; }
  .hidden-note { grid-column: 2; text-align: end; }
}
</style>
