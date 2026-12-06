<script setup lang="ts">
import { t } from '@/i18n'
</script>

<template>
  <section class="not-found">
    <!-- Only the title, by decision (2026-12-06): the header already leads everywhere -->
    <h1>{{ t.notFound.title }}</h1>
  </section>
</template>

<style scoped>
.not-found { max-width: var(--w-text); padding-block: var(--s6); }
</style>
