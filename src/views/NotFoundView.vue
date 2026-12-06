<script setup lang="ts">
import { t } from '@/i18n'
</script>

<template>
  <section class="not-found">
    <h1>{{ t.notFound.title }}</h1>
    <p>{{ t.notFound.text }}</p>
    <RouterLink to="/" class="btn">{{ t.notFound.home }}</RouterLink>
  </section>
</template>

<style scoped>
.not-found { max-width: var(--w-text); padding-block: var(--s6); }
.not-found p { margin: 0 0 var(--s5); }
</style>
