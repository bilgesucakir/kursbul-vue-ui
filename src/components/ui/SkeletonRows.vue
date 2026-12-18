<script setup lang="ts">
/** Grey placeholder rows while a list loads. The parent is aria-busy; no movement with reduced motion. */
import { t } from '@/i18n'

withDefaults(defineProps<{ rows?: number; photo?: boolean }>(), { rows: 4, photo: false })
</script>

<template>
  <div class="skeleton" aria-busy="true" role="status">
    <span class="visually-hidden">{{ t.ui.loading }}</span>
    <div v-for="n in rows" :key="n" class="skeleton-row" aria-hidden="true">
      <span v-if="photo" class="skeleton-photo" />
      <span class="skeleton-lines">
        <span class="skeleton-line long" />
        <span class="skeleton-line" />
      </span>
    </div>
  </div>
</template>

<style scoped>
/* Soft rounded blocks, no lines between rows */
.skeleton-row { display: flex; gap: var(--s4); align-items: center; padding: var(--s3) 0; }
.skeleton-photo { flex: none; width: var(--w-thumb); aspect-ratio: 4 / 3; background: var(--sunk); border-radius: var(--radius); }
.skeleton-lines { flex: 1; display: grid; gap: var(--s2); }
.skeleton-line { display: block; height: var(--h-skeleton); width: 45%; background: var(--sunk); border-radius: var(--radius); }
.skeleton-line.long { width: 70%; height: var(--h-skeleton-l); }
@media (prefers-reduced-motion: no-preference) {
  .skeleton-photo, .skeleton-line { animation: pulse 1.4s ease-in-out infinite; }
}
@keyframes pulse { 50% { opacity: 0.55; } }
</style>
