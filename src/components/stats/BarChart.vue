<script setup lang="ts">
/**
 * Bar chart of the applications per bucket (week or month), drawn as our own SVG: whole-number y axis with faint
 * gridlines, date labels under the bars (thinned so they do not touch), a tooltip per bar on hover and focus.
 * It has a spoken summary (`label`) and is always used next to a table with the same numbers. The width follows
 * the container (ResizeObserver); the height is fixed. No chart library.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { chartMax } from '@/stats/series'
import { labelIndexes, labelStep, niceTicks, shortDay, shortDayYear } from '@/stats/axis'
import { t } from '@/i18n'

const props = defineProps<{ points: { start: string; value: number }[]; label: string; monthly?: boolean }>()

const H = 220
const PAD = { left: 34, right: 8, top: 24, bottom: 28 }
const MAX_BAR = 56
/** Up to this many bars each carries its number on top (the mock); more would crowd. */
const LABEL_ALL = 14
const LABEL_W = 46

const box = ref<HTMLElement | null>(null)
const width = ref(600)
let observer: ResizeObserver | null = null
onMounted(() => {
  if (box.value && box.value.clientWidth > 0) width.value = box.value.clientWidth
  if (box.value && typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 0
      if (w > 0) width.value = Math.round(w)
    })
    observer.observe(box.value)
  }
})
onBeforeUnmount(() => observer?.disconnect())

const plotW = computed(() => Math.max(40, width.value - PAD.left - PAD.right))
const plotH = H - PAD.top - PAD.bottom
const slot = computed(() => (props.points.length ? plotW.value / props.points.length : plotW.value))
const ticks = computed(() => niceTicks(chartMax(props.points.map((p) => p.value))))
const top = computed(() => ticks.value[ticks.value.length - 1] ?? 1)
const yOf = (v: number) => PAD.top + plotH - (v / top.value) * plotH

const bars = computed(() => {
  const w = Math.max(2, Math.min(MAX_BAR, slot.value * 0.6))
  return props.points.map((p, i) => {
    const h = p.value > 0 ? Math.max(2, (p.value / top.value) * plotH) : 2
    const cx = PAD.left + slot.value * (i + 0.5)
    return {
      start: p.start,
      value: p.value,
      cx,
      x: cx - w / 2,
      y: PAD.top + plotH - h,
      w,
      h,
      zero: p.value === 0,
      last: i === props.points.length - 1,
      tip: t.stats.applications.tooltip(shortDayYear(p.start, props.monthly), p.value),
    }
  })
})

const valueLabels = computed(() => props.points.length <= LABEL_ALL)
const shown = computed(() => new Set(labelIndexes(props.points.length, labelStep(slot.value, LABEL_W))))

const active = ref<number | null>(null)
const current = ref(0)
const tip = computed(() => (active.value === null ? null : bars.value[active.value] ?? null))
const tipStyle = computed(() => {
  const b = tip.value
  if (!b) return {}
  const x = Math.min(Math.max(b.cx, 70), width.value - 70)
  return { left: `${x}px`, top: `${Math.max(0, b.y - 8)}px` }
})

const barEls = ref<SVGGElement[]>([])
function move(to: number) {
  const n = props.points.length
  if (!n) return
  const i = Math.min(n - 1, Math.max(0, to))
  current.value = i
  void nextTick(() => barEls.value[i]?.focus())
}
function onKey(e: KeyboardEvent, i: number) {
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') move(i + 1)
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') move(i - 1)
  else if (e.key === 'Home') move(0)
  else if (e.key === 'End') move(props.points.length - 1)
  else return
  e.preventDefault()
}
function show(i: number) {
  active.value = i
  current.value = i
}
function hide(i: number) {
  if (active.value === i) active.value = null
}
</script>

<template>
  <figure ref="box" class="chart" data-test="chart">
    <svg :viewBox="`0 0 ${width} ${H}`" :width="width" :height="H" role="img" :aria-label="label" class="svg">
      <g class="grid" aria-hidden="true">
        <g v-for="v in ticks" :key="v">
          <line :x1="PAD.left" :x2="width - PAD.right" :y1="yOf(v)" :y2="yOf(v)" :class="v === 0 ? 'base' : 'gridline'" />
          <text :x="PAD.left - 8" :y="yOf(v)" class="tick y" text-anchor="end" dominant-baseline="middle" data-test="y-tick">{{ v }}</text>
        </g>
      </g>
      <g aria-hidden="true">
        <template v-for="(b, i) in bars" :key="b.start">
          <text v-if="shown.has(i)" :x="b.cx" :y="H - PAD.bottom + 18" class="tick x" text-anchor="middle" data-test="x-label">{{ shortDay(b.start, monthly) }}</text>
        </template>
      </g>
      <g
        v-for="(b, i) in bars"
        :key="'bar-' + b.start"
        :ref="(el) => { if (el) barEls[i] = el as SVGGElement }"
        class="slot"
        :tabindex="i === current ? 0 : -1"
        :aria-label="b.tip"
        data-test="bar"
        @focus="show(i)"
        @blur="hide(i)"
        @mouseenter="show(i)"
        @mouseleave="hide(i)"
        @keydown="onKey($event, i)"
      >
        <rect :x="PAD.left + slot * i" :y="PAD.top" :width="slot" :height="plotH" class="hit" />
        <rect :x="b.x" :y="b.y" :width="b.w" :height="b.h" :rx="Math.min(6, b.w / 2, b.h)" :class="['bar', { zero: b.zero, last: b.last, on: active === i }]" />
        <text v-if="valueLabels" :x="b.cx" :y="b.y - 6" class="val" text-anchor="middle" aria-hidden="true" data-test="bar-value">{{ b.value }}</text>
      </g>
    </svg>
    <div v-if="tip" class="tip" :style="tipStyle" data-test="tooltip" aria-hidden="true">{{ tip.tip }}</div>
  </figure>
</template>

<style scoped>
.chart { position: relative; margin: 0; }
.svg { display: block; max-width: 100%; overflow: visible; }
.gridline { stroke: var(--field); stroke-width: 1; }
.base { stroke: var(--faint); stroke-width: 1; }
.tick { fill: var(--faint); font-size: var(--fs-small); font-family: inherit; }
.hit { fill: transparent; }
.bar { fill: var(--d3-type-education); }
.bar.last { fill: var(--d3-type-music); } /* the current week or month (the mock) */
.val { fill: var(--ink); font-size: var(--fs-small); font-weight: var(--fw-strong); font-family: inherit; }
.bar.zero { opacity: 0.35; }
.slot { outline: none; cursor: default; }
.slot:hover .bar, .slot:focus-visible .bar, .bar.on { fill: var(--primary-hover); }
.slot:focus-visible .hit { stroke: var(--focus); stroke-width: 2; rx: 3; }
.tip {
  position: absolute;
  transform: translate(-50%, -100%);
  padding: var(--s1) var(--s3);
  border-radius: var(--radius);
  background: var(--raised);
  color: var(--ink);
  font-size: var(--fs-small);
  white-space: nowrap;
  pointer-events: none;
  box-shadow: var(--shadow-pop);
}
</style>
