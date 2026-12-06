<script setup lang="ts">
/** A status is always a word plus a small icon; colour only helps (DESIGN.md). */
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'
import type { IconName } from './AppIcon.vue'
import { t } from '@/i18n'

export type StatusKind = 'new' | 'waiting' | 'accepted' | 'rejected'

const props = defineProps<{ kind: StatusKind }>()

const ICONS: Record<StatusKind, IconName> = {
  new: 'circle-dot',
  waiting: 'clock',
  accepted: 'check',
  rejected: 'x-circle',
}
const icon = computed(() => ICONS[props.kind])
</script>

<template>
  <span :class="['status', kind]">
    <AppIcon :name="icon" />
    <span>{{ t.status[kind] }}</span>
  </span>
</template>

<style scoped>
.status { display: inline-flex; align-items: center; gap: var(--s1); font-weight: 600; }
.new { color: var(--primary); }
.waiting { color: var(--warning); }
.accepted { color: var(--success); }
.rejected { color: var(--muted); }
</style>
