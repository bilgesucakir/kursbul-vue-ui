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
  <EmptyState :title="t.placeholder.title" :text="t.placeholder.text" />
</template>
