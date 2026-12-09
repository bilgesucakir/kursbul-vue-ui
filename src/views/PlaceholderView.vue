<script setup lang="ts">
/** One shared "coming soon" page for every route whose screen is built in a later UI step. */
import { computed } from 'vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import { t } from '@/i18n'

const props = defineProps<{ page: string }>()
const title = computed(() => t.pages[props.page as keyof typeof t.pages] ?? '')
</script>

<template>
  <h1>{{ title }}</h1>
  <div class="surface soon"><EmptyState :title="t.placeholder.title" :text="t.placeholder.text" /></div>
</template>

<style scoped>
.soon { margin-top: var(--s4); }
.soon :deep(.empty) { padding: 0; }
</style>
