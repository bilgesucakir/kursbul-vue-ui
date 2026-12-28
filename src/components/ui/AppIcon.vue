<script setup lang="ts">
/**
 * Our own small outline icon set (DESIGN.md). 24 x 24 box, currentColor, 1.75 stroke, no icon library.
 * Decorative by default; with `label` it becomes an image with that name.
 */
import { computed } from 'vue'

export type IconName =
  | 'search'
  | 'map-pin'
  | 'phone'
  | 'bookmark'
  | 'sparkle'
  | 'bookmark-filled'
  | 'heart'
  | 'heart-filled'
  | 'menu'
  | 'close'
  | 'chevron-down'
  | 'chevron-right'
  | 'chevron-left'
  | 'check'
  | 'pencil'
  | 'check-double'
  | 'filter'
  | 'filter-filled'
  | 'sort'
  | 'clock'
  | 'x-circle'
  | 'external'
  | 'link'
  | 'user'
  | 'calendar'
  | 'circle-dot'
  | 'bell'
  | 'send'
  | 'flag'
  | 'apply'
  | 'leave'
  | 'plus'
  | 'upload'
  | 'download'
  | 'info'
  | 'transit-metro'
  | 'transit-tram'
  | 'transit-bus'
  | 'transit-train'
  | 'transit-ferry'
  | 'transit-other'
  | 'tag'
  | 'access'
  | 'type-sports'
  | 'type-art'
  | 'type-music'
  | 'type-crafts'
  | 'type-education'
  | 'list'
  | 'map'

const props = defineProps<{ name: IconName; label?: string }>()

/** A circle and a rounded rectangle as path data, so every icon stays a list of paths. */
const circle = (cx: number, cy: number, r: number): string => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`
const rect = (x: number, y: number, w: number, h: number, r: number): string =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`

const PATHS: Record<IconName, string[]> = {
  search: ['M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14z', 'M20 20l-4.2-4.2'],
  'map-pin': ['M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z', 'M12 7.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5z'],
  phone: ['M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z'],
  sparkle: ['M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z', 'M19 15v4M17 17h4'],
  bookmark: ['M6 3h12v18l-6-4.5L6 21z'],
  'bookmark-filled': ['M6 3h12v18l-6-4.5L6 21z'],
  heart: ['M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.1a4.3 4.3 0 0 1 7.5 2.7C19.5 15.4 12 20 12 20z'],
  'heart-filled': ['M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.1a4.3 4.3 0 0 1 7.5 2.7C19.5 15.4 12 20 12 20z'],
  menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  'chevron-down': ['M6 9l6 6 6-6'],
  'chevron-right': ['M9 6l6 6-6 6'],
  'chevron-left': ['M15 6l-6 6 6 6'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  pencil: ['M4 20h4L19 9a2.83 2.83 0 0 0-4-4L4 16z', 'M13.5 6.5l4 4'],
  /* Tümünü okundu işaretle: two ticks */
  'check-double': ['M2.5 12.5L7 17l8-9.5', 'M11 15.5l1.5 1.5L21.5 7.5'],
  /* Filtreler: a funnel; the -filled twin is painted in, for "a filter is set" */
  filter: ['M4 5h16l-6.2 7.6V19l-3.6-1.8v-4.6z'],
  sort: ['M7 5v14', 'M4 16l3 3 3-3', 'M17 19V5', 'M14 8l3-3 3 3'],
  'filter-filled': ['M4 5h16l-6.2 7.6V19l-3.6-1.8v-4.6z'],
  clock: ['M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z', 'M12 7v5l3 2'],
  'x-circle': ['M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z', 'M9 9l6 6', 'M15 9l-6 6'],
  link: ['M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1', 'M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'],
  external: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5'],
  user: ['M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8z', 'M4 20a8 8 0 0 1 16 0'],
  calendar: ['M4 6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z', 'M4 10h16', 'M8 3v4', 'M16 3v4'],
  'circle-dot': ['M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z', 'M12 10a2 2 0 1 0 0 4a2 2 0 0 0 0-4z'],
  bell: ['M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z', 'M10 21a2 2 0 0 0 4 0'],
  send: ['M21 3L10.5 13.5', 'M21 3l-6.5 18-4-7.5L3 9.5z'],
  flag: ['M5 21V4', 'M5 4h12l-2.5 4 2.5 4H5'],
  /* Kurstan ayrıl: an arrow leaving a door frame */
  leave: ['M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5', 'M14 8l4 4-4 4', 'M18 12H9'],
  /* Başvur: a clipboard with a tick */
  apply: ['M9 3h6v3H9z', 'M9 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-3', 'M9 14l2 2 4-4'],
  plus: ['M12 5v14', 'M5 12h14'],
  upload: ['M12 16V4', 'M7 9l5-5 5 5', 'M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3'],
  download: ['M12 4v12', 'M7 11l5 5 5-5', 'M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3'],
  info: ['M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z', 'M12 11v6', 'M12 7.5v.5'],
  // Transit stops (approved by the owner 2026-12-12)
  'transit-metro': [circle(12, 12, 9), 'M8 16V8.5l4 5 4-5V16'],
  'transit-tram': ['M9 3h6M12 3v4', rect(6, 7, 12, 11, 2.5), 'M6 12h12', circle(9, 15, 0.6), circle(15, 15, 0.6), 'M8 18l-1.5 3M16 18l1.5 3'],
  'transit-bus': ['M3 17V8a2 2 0 0 1 2-2h13.5a2 2 0 0 1 1.9 1.4L21 10v7z', 'M3 11h18M8 6v5M13 6v5', 'M3 17h1.5M9.5 17h5M19.5 17H21', circle(7, 17.5, 2), circle(17, 17.5, 2)],
  'transit-train': ['M7 17V8a5 5 0 0 1 10 0v9z', 'M7 11h10', circle(12, 14.5, 0.6), 'M9 17l-3 4M15 17l3 4M7.5 19.5h9'],
  'transit-ferry': ['M10 5h2v4', rect(7, 9, 9, 5, 1), 'M3 14h18l-2.5 4h-13z', 'M3 21c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1'],
  // Design 3.0: one shape per course type (ball, brush, note, scissors, book) and the Liste / Harita pair
  'type-sports': [circle(12, 12, 8), 'M4.5 9.5c4 1 11 1 15 0M4.5 14.5c4-1 11-1 15 0M12 4v16'],
  'type-art': ['M14 4l6 6-8 8-6-6z', 'M6 12c-2 1-2 4-3 7 3-1 6-1 7-3'],
  'type-music': ['M9 18V6l10-2v12', circle(6.5, 18, 2.5), circle(16.5, 16, 2.5)],
  'type-crafts': [circle(12, 12, 9), circle(9.5, 9.5, 1), circle(14.5, 9.5, 1), circle(9.5, 14.5, 1), circle(14.5, 14.5, 1)],
  'type-education': ['M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z'],
  list: ['M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01'],
  map: ['M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z', 'M9 4v14M15 6v14'],
  tag: ['M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8 8-9 9z', circle(8, 8, 1.5)],
  access: [circle(12, 4.5, 1.8), 'M5.5 8.5h13M12 8.5v5M12 13.5l-3.5 7M12 13.5l3.5 7'],
  'transit-other': ['M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z', circle(12, 10, 2.3)],
}

const paths = computed(() => PATHS[props.name])
const filled = computed(() => props.name === 'bookmark-filled' || props.name === 'heart-filled' || props.name === 'filter-filled')
</script>

<template>
  <svg
    class="icon"
    viewBox="0 0 24 24"
    :fill="filled ? 'currentColor' : 'none'"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    :role="label ? 'img' : undefined"
    :aria-label="label || undefined"
    :aria-hidden="label ? undefined : 'true'"
    focusable="false"
  >
    <path v-for="d in paths" :key="d" :d="d" />
  </svg>
</template>

<style scoped>
.icon { width: var(--icon); height: var(--icon); flex: none; vertical-align: -0.25em; }
</style>
