<script setup lang="ts">
/**
 * Excel'e aktar of Yoklama (API doc 32 section 5, doc 24): the shared export form (src/components/panel/ExportForm.vue) with the
 * Yoklama texts and the Yoklama download. The result is said in the page message at the top (the parent shows it).
 */
import { attendanceApi } from '@/api/attendance'
import ExportForm from '@/components/panel/ExportForm.vue'
import { t } from '@/i18n'

const props = defineProps<{ providerId: string; courseId: string; from?: string; to?: string }>()
const emit = defineEmits<{ notice: [kind: 'success' | 'error', text: string] }>()

const run = (from: string, to: string | undefined) => attendanceApi.exportFile(props.providerId, props.courseId, { from, to })
</script>

<template>
  <ExportForm :texts="t.attendance.export" :run="run" :from="from" :to="to" @notice="(kind, text) => emit('notice', kind, text)" />
</template>
