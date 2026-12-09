<script setup lang="ts">
/** A status is always a word in a pill with a dot; colour only helps (DESIGN.md 5). */
import { computed } from 'vue'
import { t } from '@/i18n'

export type StatusKind = 'new' | 'waiting' | 'accepted' | 'rejected' | 'draft' | 'published' | 'archived' | 'hold' | 'active' | 'passive' | 'paid' | 'notRecorded' | 'cancelled' | 'loanOpen' | 'loanReturned' | 'loanGivenAway' | 'overdue' | 'submitted' | 'inReview' | 'tryout' | 'notAccepted' | 'withdrawn' | 'left' | 'removed' | 'courseGone'

type Tone = 'ok' | 'warn' | 'bad' | 'neutral' | 'info'

const props = defineProps<{ kind: StatusKind }>()

const TONES: Record<StatusKind, Tone> = {
  new: 'info',
  waiting: 'warn',
  accepted: 'ok',
  rejected: 'bad',
  draft: 'neutral',
  published: 'ok',
  archived: 'neutral',
  hold: 'bad',
  active: 'ok',
  passive: 'neutral',
  paid: 'ok',
  notRecorded: 'neutral',
  cancelled: 'neutral',
  loanOpen: 'info',
  loanReturned: 'ok',
  loanGivenAway: 'neutral',
  overdue: 'bad',
  submitted: 'neutral',
  inReview: 'info',
  tryout: 'warn',
  notAccepted: 'neutral',
  withdrawn: 'neutral',
  left: 'neutral',
  removed: 'neutral',
  courseGone: 'neutral',
}
const tone = computed(() => TONES[props.kind])
</script>

<template>
  <span :class="['pill', tone === 'neutral' ? '' : tone, kind]">
    <span class="dot" aria-hidden="true" />
    <span>{{ t.status[kind] }}</span>
  </span>
</template>
