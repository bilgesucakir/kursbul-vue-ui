<script setup lang="ts">
/**
 * One card of İstatistikler (the 2026-12-23 mock): a title with the section's dot, a short line under it, then the chart.
 * The title always shows; while loading a skeleton, on failure the retry, and when there is nothing to draw the words
 * "Yeterli veri yok" (owner 2026-12-24) in place of the chart.
 */
import ErrorState from '@/components/ui/ErrorState.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import type { SectionState } from '@/stats/useSection'
import { t } from '@/i18n'

defineProps<{
  id: string
  title: string
  sub?: string
  /** A Design 3.0 colour token for the dot. */
  accent: string
  state: SectionState
  /** True when the answer came but there is not enough to draw. */
  empty?: boolean
  error?: string | null
}>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <section class="stat-card surface" :aria-labelledby="id" :style="{ '--accent': accent }" data-test="stat-card">
    <h2 :id="id">{{ title }}</h2>
    <p v-if="sub" class="sub">{{ sub }}</p>
    <SkeletonRows v-if="state === 'loading' || state === 'idle'" :rows="3" />
    <ErrorState v-else-if="state === 'error'" :message="error ?? ''" @retry="$emit('retry')" />
    <p v-else-if="state === 'locked'" class="none" data-test="card-locked">{{ t.stats.locked }}</p>
    <p v-else-if="empty" class="none" data-test="card-none">{{ t.stats.notEnough }}</p>
    <slot v-else />
  </section>
</template>

<style scoped>
.stat-card { min-width: 0; padding: var(--s5); border-radius: var(--d3-radius-card); }
h2 { display: flex; align-items: center; gap: var(--s2); margin: 0; font-size: var(--fs-item); }
h2::before { content: ''; flex: none; width: var(--s3); height: var(--s3); border-radius: 50%; background: var(--accent); }
.sub { margin: var(--s1) 0 var(--s4); color: var(--muted); font-size: var(--fs-small); }
h2 + :not(.sub) { margin-top: var(--s4); }
.none { margin: 0; color: var(--muted); }
</style>
