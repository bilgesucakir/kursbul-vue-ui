<script setup lang="ts">
/**
 * "Şikayet et": an icon-only flag button (the words are its tooltip and its accessible name) in the action row of a public page (a course or a kurum), as tall as the buttons beside it. Only for a signed-in account with a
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
    <button type="button" class="report-btn" :title="t.report.action" :aria-label="t.report.action" data-test="report-open" @click="open = true"><AppIcon name="flag" /></button>
    <ReportDialog :open="open" :target-type="targetType" :target-id="targetId" @close="open = false" @done="emit('sent')" />
  </div>
</template>

<style scoped>
.report-end { display: inline-flex; align-items: center; }
.report-btn { display: inline-grid; place-items: center; width: var(--chip-h); height: var(--chip-h); padding: 0; border: 0; border-radius: var(--radius); background: var(--error-soft); color: var(--error); cursor: pointer; } /* red flag on a soft red block, as tall as the buttons beside it (owner, 2026-12-18); the chat message flag stays a bare icon */
.report-btn:hover, .report-btn:focus-visible { background: var(--error-soft); color: var(--error); filter: brightness(1.15); }
</style>
