<script setup lang="ts">
/** The dates of one application as a short list (the API has no history list): sent, first answer, accepted, ended. */
import { computed } from 'vue'
import type { ApplicationDetail } from '@/api/types'
import { statusLabel } from '@/applications/display'
import { timeline } from '@/applications/status'
import { formatDateTime } from '@/format'
import { t } from '@/i18n'

const props = defineProps<{ app: ApplicationDetail; provider: boolean }>()
const entries = computed(() =>
  timeline(props.app, props.provider).map((e) => ({
    key: `${e.key}-${e.at}`,
    label: e.key === 'ended' && e.status ? statusLabel(e.status) : (t.appView.timeline[e.key] ?? ''),
    when: formatDateTime(e.at),
  })),
)
</script>

<template>
  <section aria-labelledby="tl-title" data-test="timeline">
    <h2 id="tl-title">{{ t.appView.history }}</h2>
    <div class="surface">
      <ol class="steps">
        <li v-for="e in entries" :key="e.key"><span class="dot" aria-hidden="true" /><strong>{{ e.label }}</strong> <span class="when">{{ e.when }}</span></li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
section { margin-top: var(--s4); } /* the same gap as between the other sections of the page */
section h2 { font-size: var(--fs-item); margin: 0 0 var(--s3); }
.steps { list-style: none; margin: 0; padding: 0; }
.steps li { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--s3); padding: var(--s1) 0; }
.dot { width: var(--s2); height: var(--s2); border-radius: 50%; background: var(--primary); flex: none; }
.when { color: var(--muted); }
</style>
