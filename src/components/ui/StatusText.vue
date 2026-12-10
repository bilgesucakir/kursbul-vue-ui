<script setup lang="ts">
/**
 * A status is always a word in a pill with a dot; colour only helps (DESIGN.md 5).
 * The colour follows the meaning: good = green, a negative end (not accepted, withdrawn, left, removed, cancelled, gone) = red,
 * "waiting for the tryout" = amber, sent / waiting / in review = grey.
 */
import { computed } from 'vue'
import { t } from '@/i18n'

export type StatusKind = 'new' | 'waiting' | 'accepted' | 'rejected' | 'draft' | 'published' | 'archived' | 'hold' | 'active' | 'passive' | 'paid' | 'notRecorded' | 'cancelled' | 'loanOpen' | 'loanReturned' | 'loanGivenAway' | 'overdue' | 'submitted' | 'inReview' | 'tryout' | 'notAccepted' | 'withdrawn' | 'left' | 'removed' | 'courseGone'

type Tone = 'ok' | 'warn' | 'bad' | 'neutral' | 'info'

const props = defineProps<{ kind: StatusKind }>()

const TONES: Record<StatusKind, Tone> = {
  new: 'info',
  waiting: 'neutral',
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
  cancelled: 'bad',
  loanOpen: 'info',
  loanReturned: 'ok',
  loanGivenAway: 'neutral',
  overdue: 'bad',
  submitted: 'neutral',
  inReview: 'neutral',
  tryout: 'warn',
  notAccepted: 'bad',
  withdrawn: 'bad',
  left: 'bad',
  removed: 'bad',
  courseGone: 'bad',
}
const tone = computed(() => TONES[props.kind])
</script>

<template>
  <span :class="['pill', tone === 'neutral' ? '' : tone, kind]">
    <span class="dot" aria-hidden="true" />
    <span>{{ t.status[kind] }}</span>
  </span>
</template>
