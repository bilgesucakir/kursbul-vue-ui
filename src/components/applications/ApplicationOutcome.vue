<script setup lang="ts">
/**
 * What the kurum entered on one application: the tryout (date and time on the Turkish clock, place, note), and the reason and
 * note of a rejection, and the note of a removal. The applicant sees the same words (the API says so, and the kurum is told
 * next to the field). Everything is shown as text with line breaks kept.
 */
import { computed } from 'vue'
import type { ApplicationDetail } from '@/api/types'
import { tryoutWhen } from '@/applications/display'
import { t } from '@/i18n'

const props = defineProps<{ app: ApplicationDetail }>()
const hasDecision = computed(() => !!props.app.rejectionReason || !!props.app.rejectionNote || !!props.app.removalNote)
</script>

<template>
  <section v-if="app.tryout" class="outcome" aria-labelledby="out-tryout" data-test="tryout">
    <h2 id="out-tryout">{{ t.appView.tryout }}</h2>
    <div class="box info">
      <dl class="facts">
        <div class="fact"><dt>{{ t.appView.tryoutWhen }}</dt><dd data-test="tryout-when">{{ tryoutWhen(app.tryout.at) }}</dd></div>
        <div class="fact"><dt>{{ t.appView.tryoutPlace }}</dt><dd class="text">{{ app.tryout.place }}</dd></div>
        <div v-if="app.tryout.notes" class="fact"><dt>{{ t.appView.tryoutNotes }}</dt><dd class="text">{{ app.tryout.notes }}</dd></div>
      </dl>
    </div>
  </section>

  <section v-if="hasDecision" class="outcome" aria-labelledby="out-decision" data-test="decision">
    <h2 id="out-decision">{{ t.appView.decision }}</h2>
    <div class="box decision">
      <dl class="facts">
        <div v-if="app.rejectionReason" class="fact"><dt>{{ t.appView.reason }}</dt><dd>{{ t.appView.reasons[app.rejectionReason] }}</dd></div>
        <div v-if="app.rejectionNote" class="fact"><dt>{{ t.appView.reasonNote }}</dt><dd class="text" data-test="rejection-note">{{ app.rejectionNote }}</dd></div>
        <div v-if="app.removalNote" class="fact"><dt>{{ t.appView.removalNote }}</dt><dd class="text" data-test="removal-note">{{ app.removalNote }}</dd></div>
      </dl>
    </div>
  </section>
</template>

<style scoped>
/* The kurum's answer: a tinted notice, no outline */
.outcome { margin-bottom: var(--s4); }
.box { padding: var(--s4) var(--s5); border-radius: var(--radius-card); background: var(--sunk); }
.box.info { background: var(--primary-soft); }
.box.decision { background: var(--error-soft); }
.outcome h2 { font-size: var(--fs-item); }
.facts { margin: 0; }
.fact { display: grid; grid-template-columns: 10rem minmax(0, 1fr); gap: var(--s3); padding: var(--s1) 0; }
.fact dt { color: var(--muted); }
.fact dd { margin: 0; }
.text { white-space: pre-line; overflow-wrap: anywhere; }
@media (max-width: 599px) { .fact { grid-template-columns: 1fr; gap: 0; } }
</style>
