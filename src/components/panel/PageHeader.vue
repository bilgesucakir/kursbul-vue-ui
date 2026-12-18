<script setup lang="ts">
/** The page title (and an optional one-line lead) on the left and the page's actions (the default slot: one filled primary, secondary tints) on the right, centred on the title's line (DESIGN.md 4, page headers). */
defineProps<{ title: string; lead?: string }>()
</script>

<template>
  <header class="page-head">
    <div class="page-title">
      <h1>{{ title }}</h1>
      <p v-if="lead" class="lead">{{ lead }}</p>
    </div>
    <div v-if="$slots.default" class="page-action"><slot /></div>
  </header>
</template>

<style scoped>
.page-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s3) var(--s4); margin-bottom: var(--gap-page-head); }
.page-title { min-width: 0; }
.page-head h1 { margin: 0; }
.page-action { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3); }
</style>
