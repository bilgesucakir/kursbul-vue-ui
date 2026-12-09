<script setup lang="ts">
/** The message at the top of a panel page (PageMessage: a soft tinted block) and, for a stale version (409), the "Son halini yükle" button. */
import PageMessage from '@/components/ui/PageMessage.vue'
import type { Notice } from '@/composables/useNotice'
import { t } from '@/i18n'

defineProps<{ notice: Notice | null; reloadLabel?: string }>()
defineEmits<{ reload: [] }>()
</script>

<template>
  <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />
  <p v-if="notice?.reload" class="reload">
    <button type="button" class="btn secondary small" @click="$emit('reload')">{{ reloadLabel ?? t.provider.reload }}</button>
  </p>
</template>

<style scoped>
.reload { margin: calc(-1 * var(--s2)) 0 var(--s4); }
</style>
