<script setup lang="ts">
/** The page title on the left and the page's one main action (the default slot) on the right of the same line. */
defineProps<{ title: string }>()
</script>

<template>
  <header class="page-head">
    <h1>{{ title }}</h1>
    <div v-if="$slots.default" class="page-action"><slot /></div>
  </header>
</template>

<style scoped>
.page-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s3) var(--s4); margin-bottom: var(--s4); }
.page-head h1 { margin: 0; }
</style>
