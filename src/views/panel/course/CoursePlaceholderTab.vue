<script setup lang="ts">
/** Başvurular, Üyeler and Kurs alanı of one course: built in UI 7 and UI 8. The course page already has their routes. */
import EmptyState from '@/components/ui/EmptyState.vue'
import { t } from '@/i18n'
</script>

<template>
  <EmptyState :title="t.placeholder.title" :text="t.placeholder.text" />
</template>
