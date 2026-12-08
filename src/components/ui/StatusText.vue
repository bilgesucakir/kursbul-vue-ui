<script setup lang="ts">
/** A status is always a word plus a small icon; colour only helps (DESIGN.md). */
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'
import type { IconName } from './AppIcon.vue'
import { t } from '@/i18n'

export type StatusKind = 'new' | 'waiting' | 'accepted' | 'rejected' | 'draft' | 'published' | 'archived' | 'hold' | 'active' | 'passive' | 'paid' | 'notRecorded' | 'cancelled'

const props = defineProps<{ kind: StatusKind }>()

const ICONS: Record<StatusKind, IconName> = {
  new: 'circle-dot',
  waiting: 'clock',
  accepted: 'check',
  rejected: 'x-circle',
  draft: 'circle-dot',
  published: 'check',
  archived: 'x-circle',
  hold: 'x-circle',
  active: 'check',
  passive: 'x-circle',
  paid: 'check',
  notRecorded: 'circle-dot',
  cancelled: 'x-circle',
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
.rejected, .archived, .passive, .notRecorded, .cancelled { color: var(--muted); }
.draft { color: var(--ink); }
.published, .active, .paid { color: var(--success); }
.hold { color: var(--error); }
</style>
