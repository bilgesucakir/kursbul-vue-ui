<script setup lang="ts">
/**
 * "Şikayet et": a soft red button with the flag icon and the words (`.btn.flag`, the one button size) in the action row of a public page (a course or a kurum). Only for a signed-in account with a
 * verified email (signed out: nothing). Opens the shared ReportDialog; after a saved report it says `sent` (the page shows the notice).
 */
import { ref } from 'vue'
import type { ReportTarget } from '@/api/chat'
import ReportDialog from '@/components/chat/ReportDialog.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { session } from '@/auth/session'
import { t } from '@/i18n'

defineProps<{ targetType: ReportTarget; targetId: string }>()
const emit = defineEmits<{ sent: [] }>()

const open = ref(false)
</script>

<template>
  <div v-if="session.isAuthenticated.value && session.isVerified.value" class="report-end">
    <button type="button" class="btn flag" data-test="report-open" @click="open = true"><AppIcon name="flag" />{{ t.report.action }}</button>
    <ReportDialog :open="open" :target-type="targetType" :target-id="targetId" @close="open = false" @done="emit('sent')" />
  </div>
</template>

<style scoped>
.report-end { display: contents; } /* the button is a plain button of the row it sits in */
</style>
