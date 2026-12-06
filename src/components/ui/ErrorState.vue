<script setup lang="ts">
/** A failed load: what happened, and a "Tekrar dene" button. */
import { t } from '@/i18n'
import EmptyState from './EmptyState.vue'

defineProps<{ message?: string | null }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <div role="alert">
    <EmptyState :title="t.ui.loadFailedTitle" :text="message ?? undefined">
      <button type="button" class="btn secondary" @click="$emit('retry')">{{ t.ui.retry }}</button>
    </EmptyState>
  </div>
</template>
