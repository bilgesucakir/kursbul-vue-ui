<script setup lang="ts">
/**
 * The visibility funnel: one bar per step with its number, and the share that went on to the next step written between
 * two steps. The shares are text, so nothing depends on colour.
 */
import { computed } from 'vue'
import type { FunnelNumbers } from '@/api/stats'
import { funnelSteps } from '@/stats/funnel'
import { formatCount, formatPercent } from '@/stats/format'
import { t } from '@/i18n'

const props = defineProps<{ numbers: FunnelNumbers; previous?: FunnelNumbers | null }>()
const steps = computed(() => funnelSteps(props.numbers))
const stepName = (k: string) => t.stats.visibility.steps[k] ?? k
</script>

<template>
  <ol class="funnel" :aria-label="t.stats.visibility.label" data-test="funnel">
    <template v-for="(s, i) in steps" :key="s.key">
      <li v-if="i > 0" class="between" data-test="funnel-rate">
        {{ s.rate === null ? t.stats.visibility.noRate : t.stats.visibility.rate(formatPercent(s.rate)) }}
      </li>
      <li class="step" data-test="funnel-step">
        <span class="name">{{ stepName(s.key) }}</span>
        <span class="track" aria-hidden="true"><span class="fill" :style="{ width: `${s.width}%` }" /></span>
        <span class="num">
          {{ formatCount(s.count) }}
          <span v-if="previous" class="prev">{{ t.stats.visibility.previous(previous[s.key]) }}</span>
        </span>
      </li>
    </template>
  </ol>
</template>

<style scoped>
.funnel { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s1); }
.step { display: grid; grid-template-columns: minmax(8rem, 12rem) 1fr minmax(4rem, 9rem); align-items: center; gap: var(--s3); }
.track { height: 0.75rem; background: var(--field); border-radius: var(--radius-pill); overflow: hidden; }
.fill { display: block; height: 100%; background: var(--primary); border-radius: var(--radius-pill); }
.num { text-align: end; font-variant-numeric: tabular-nums; font-weight: var(--fw-label); display: grid; }
.prev { font-weight: 400; color: var(--muted); font-size: var(--fs-small); }
.between { color: var(--muted); font-size: var(--fs-small); margin: 0 0 0 var(--s3); }
@media (max-width: 36rem) {
  .step { grid-template-columns: 1fr auto; }
  .track { grid-column: 1 / 3; grid-row: 2; }
}
</style>
