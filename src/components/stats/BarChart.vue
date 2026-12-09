<script setup lang="ts">
/**
 * Thin bars per week (or month) as a small SVG: the blue bar on a grey slot. It has a spoken summary (`label`) and is
 * always used next to a table with the same numbers. Texts are plain HTML under the chart, not inside the SVG.
 */
import { computed } from 'vue'
import { chartMax, layoutBars } from '@/stats/series'
import { t } from '@/i18n'

const props = defineProps<{ points: { start: string; value: number }[]; label: string; firstLabel: string; lastLabel: string }>()
const W = 600
const H = 120
const bars = computed(() => layoutBars(props.points, W, H))
const slot = computed(() => (props.points.length ? W / props.points.length : 0))
const max = computed(() => chartMax(props.points.map((p) => p.value)))
</script>

<template>
  <figure class="chart" data-test="chart">
    <svg :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="label" preserveAspectRatio="none" class="svg">
      <g v-for="(b, i) in bars" :key="b.start">
        <rect :x="i * slot + (slot - b.w) / 2" :y="H - 2" :width="b.w" height="2" rx="1" class="slot" />
        <rect v-if="b.h > 0" :x="b.x" :y="b.y" :width="b.w" :height="b.h" rx="2" class="bar" />
      </g>
    </svg>
    <figcaption class="axis">
      <span>{{ firstLabel }}</span>
      <span>{{ t.stats.applications.peak(max) }}</span>
      <span>{{ lastLabel }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
.chart { margin: 0; max-width: 40rem; }
.svg { display: block; width: 100%; height: 7.5rem; }
.slot { fill: var(--field); }
.bar { fill: var(--primary); }
.axis { display: flex; justify-content: space-between; gap: var(--s3); margin-top: var(--s2); color: var(--muted); font-size: var(--fs-small); }
</style>
