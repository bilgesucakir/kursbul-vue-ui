<script setup lang="ts">
/**
 * Süreç: every status the application went through, newest first (API doc 19 `history`; owner 2026-12-23). One row per step: the
 * status as its pill in the status colours (StatusText), the time at the right. A long word wraps; the time never moves under it.
 */
import { computed } from 'vue'
import type { ApplicationDetail } from '@/api/types'
import StatusText from '@/components/ui/StatusText.vue'
import { statusKind, steps } from '@/applications/status'
import { formatDateTime } from '@/format'
import { t } from '@/i18n'

const props = defineProps<{ app: ApplicationDetail }>()
const rows = computed(() => steps(props.app).map((s, i) => ({ key: `${s.status}-${s.at}-${i}`, kind: statusKind(s.status), when: formatDateTime(s.at) })))
</script>

<template>
  <section aria-labelledby="tl-title" data-test="timeline">
    <h2 id="tl-title">{{ t.appView.history }}</h2>
    <div class="surface">
      <ol class="steps">
        <li v-for="r in rows" :key="r.key" data-test="step">
          <StatusText :kind="r.kind" class="what" />
          <time class="when">{{ r.when }}</time>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
section { margin-top: var(--s4); } /* the same gap as between the other sections of the page */
section h2 { font-size: var(--fs-item); margin: 0 0 var(--s3); }
.steps { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s1); }
.steps li { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); padding: var(--s1) 0; }
.what { min-width: 0; }
.when { flex: none; color: var(--muted); font-variant-numeric: tabular-nums; }
</style>
