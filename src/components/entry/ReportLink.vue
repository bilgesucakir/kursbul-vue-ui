<script setup lang="ts">
/**
 * "Şikayet et": a quiet small button on the top row of a public page (a course or a kurum), at the right end of the row it is put in. Only for a signed-in account with a
 * verified email (signed out: nothing). Opens the shared ReportDialog; after a saved report it says `sent` (the page shows the notice).
 */
import { ref } from 'vue'
import type { ReportTarget } from '@/api/chat'
import ReportDialog from '@/components/chat/ReportDialog.vue'
import { session } from '@/auth/session'
import { t } from '@/i18n'

defineProps<{ targetType: ReportTarget; targetId: string }>()
const emit = defineEmits<{ sent: [] }>()

const open = ref(false)
</script>

<template>
  <div v-if="session.isAuthenticated.value && session.isVerified.value" class="report-end">
    <button type="button" class="btn quiet small" data-test="report-open" @click="open = true">{{ t.report.action }}</button>
    <ReportDialog :open="open" :target-type="targetType" :target-id="targetId" @close="open = false" @done="emit('sent')" />
  </div>
</template>

<style scoped>
.report-end { margin-inline-start: auto; }
</style>
