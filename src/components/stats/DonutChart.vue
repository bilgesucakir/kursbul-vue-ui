<script setup lang="ts">
/**
 * A donut with its legend (the 2026-12-23 mock): the total in the middle, one ring piece per slice with a small gap,
 * and a legend that names every slice with its number and share, so nothing depends on colour. Hovering or focusing
 * a piece shows its line. Our own SVG, no chart library.
 */
import { computed, ref } from 'vue'
import type { Slice } from '@/stats/cards'
import { formatCount, formatPercent } from '@/stats/format'

const props = defineProps<{ slices: Slice[]; label: string; unit: string; size?: number }>()

const S = computed(() => props.size ?? 150)
const R = computed(() => S.value / 2 - 14)
const C = computed(() => 2 * Math.PI * R.value)
const GAP = 3
const total = computed(() => props.slices.reduce((s, x) => s + x.count, 0))

const pieces = computed(() => {
  let offset = 0
  return props.slices.map((x) => {
    const len = C.value * x.share
    const piece = { ...x, dash: `${Math.max(0, len - (props.slices.length > 1 ? GAP : 0))} ${C.value}`, offset: -offset }
    offset += len
    return piece
  })
})
const line = (x: Slice) => `${x.label}: ${formatCount(x.count)} (${formatPercent(x.share)})`
const active = ref<string | null>(null)
const spoken = computed(() => `${props.label}: ${props.slices.map(line).join(', ')}`)
</script>

<template>
  <div class="donut" data-test="donut">
    <svg :width="S" :height="S" :viewBox="`0 0 ${S} ${S}`" role="img" :aria-label="spoken">
      <g :transform="`rotate(-90 ${S / 2} ${S / 2})`">
        <circle :cx="S / 2" :cy="S / 2" :r="R" class="track" />
        <circle
          v-for="p in pieces"
          :key="p.key"
          :cx="S / 2"
          :cy="S / 2"
          :r="R"
          :stroke="p.color"
          :stroke-dasharray="p.dash"
          :stroke-dashoffset="p.offset"
          :class="['piece', { dim: active !== null && active !== p.key }]"
          @mouseenter="active = p.key"
          @mouseleave="active = null"
        ><title>{{ line(p) }}</title></circle>
      </g>
      <text x="50%" y="48%" text-anchor="middle" class="big">{{ formatCount(total) }}</text>
      <text x="50%" :y="`${48 + 100 / 7}%`" text-anchor="middle" class="unit">{{ unit }}</text>
    </svg>
    <ul class="legend" :aria-label="label">
      <li v-for="p in slices" :key="p.key" :class="{ on: active === p.key }" data-test="legend-row" @mouseenter="active = p.key" @mouseleave="active = null">
        <span class="sw" :style="{ background: p.color }" aria-hidden="true" />
        <span class="name">{{ p.label }}</span>
        <span class="n">{{ formatCount(p.count) }}</span>
        <span class="p">{{ formatPercent(p.share) }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.donut { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s4) var(--s5); }
svg { flex: none; overflow: visible; }
.track { fill: none; stroke: var(--field); stroke-width: 22; }
.piece { fill: none; stroke-width: 22; transition: opacity 0.12s; cursor: default; }
.piece.dim { opacity: 0.35; }
.big { fill: var(--ink); font-size: calc(var(--fs-item) * 1.6); font-weight: 900; }
.unit { fill: var(--faint); font-size: var(--fs-small); }
.legend { flex: 1 1 var(--w-col-s); min-width: 0; list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s2); }
.legend li { display: flex; align-items: center; gap: var(--s2); border-radius: var(--radius); }
.legend li.on .name { color: var(--ink); font-weight: var(--fw-label); }
/* the legend swatch is the key to the ring, not decoration: it names which piece is which */
.sw { flex: none; width: var(--s3); height: var(--s3); border-radius: 1px; }
.name { min-width: 0; overflow-wrap: anywhere; color: var(--muted); }
.n { margin-inline-start: auto; font-weight: var(--fw-label); font-variant-numeric: tabular-nums; }
.p { min-width: 3.2em; text-align: end; color: var(--faint); font-size: var(--fs-small); font-variant-numeric: tabular-nums; }
</style>
