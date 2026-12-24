<script setup lang="ts">
/**
 * "Görüntülenme ve başvuru" (the 2026-12-23 mock): one row per step with its name and number over a bar that shows its
 * share of the first step, and between two steps the share that went on. Text carries every number.
 */
import type { Step } from '@/stats/cards'
import { formatCount, formatPercent } from '@/stats/format'
import { t } from '@/i18n'

defineProps<{ steps: Step[] }>()
</script>

<template>
  <ol class="funnel" :aria-label="t.stats.visibility.label" data-test="funnel">
    <li v-for="(s, i) in steps" :key="s.key" class="step" data-test="funnel-step" :title="`${t.stats.cards.stepNames[s.key]}: ${formatCount(s.count)}`">
      <p v-if="i > 0" class="rate" data-test="funnel-rate">{{ s.rate === null ? t.stats.visibility.noRate : t.stats.visibility.rate(formatPercent(s.rate)) }}</p>
      <div class="top">
        <span>{{ t.stats.cards.stepNames[s.key] }}</span>
        <b>{{ formatCount(s.count) }}</b>
      </div>
      <span class="track" aria-hidden="true"><span class="fill" :style="{ width: `${s.width}%` }" /></span>
    </li>
  </ol>
</template>

<style scoped>
.funnel { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s3); }
.top { display: flex; justify-content: space-between; gap: var(--s3); }
.top b { font-variant-numeric: tabular-nums; }
.track { display: block; height: var(--s3); margin-top: var(--s1); background: var(--field); border-radius: var(--radius-pill); overflow: hidden; }
.fill { display: block; height: 100%; background: var(--d3-type-education); border-radius: var(--radius-pill); }
.rate { margin: 0 0 var(--s1); color: var(--faint); font-size: var(--fs-small); }
.rate::before { content: '↓ '; }
</style>
