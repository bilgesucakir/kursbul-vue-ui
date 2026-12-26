<script setup lang="ts">
/** "Kaydedilmemiş değişiklikler var": the question before a form with unsaved changes is left (useUnsavedGuard). */
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import type { UnsavedGuard } from '@/composables/useUnsavedGuard'
import { t } from '@/i18n'

defineProps<{ guard: UnsavedGuard }>()
</script>

<template>
  <ConfirmDialog
    :open="guard.open.value"
    :title="t.dialog.unsavedTitle"
    :text="t.dialog.unsavedText"
    :confirm-label="t.dialog.leave"
    undoable
    data-test="unsaved-dialog"
    @confirm="guard.leave()"
    @cancel="guard.stay()"
  />
</template>
