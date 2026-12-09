<script setup lang="ts">
/** A report's status as a pill with a dot and a word (open = amber, resolved = green, dismissed = grey). */
import { computed } from 'vue'
import type { ReportStatus } from '@/api/adminTypes'
import { t } from '@/i18n'

const props = defineProps<{ status: ReportStatus }>()
const tone = computed(() => (props.status === 'OPEN' ? 'warn' : props.status === 'RESOLVED' ? 'ok' : ''))
</script>

<template>
  <span :class="['pill', tone]"><span class="dot" aria-hidden="true" />{{ t.admin.reports.statuses[status] ?? status }}</span>
</template>
