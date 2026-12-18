<script setup lang="ts">
/** The way back to the list above a detail page: a left arrow and the list's name, quiet, at the top left. One look on every detail page. */
import type { RouteLocationRaw } from 'vue-router'
import AppIcon from './AppIcon.vue'

defineProps<{ to: RouteLocationRaw; label: string }>()
</script>

<template>
  <p class="back-link">
    <RouterLink :to="to" data-test="back"><AppIcon name="chevron-left" />{{ label }}</RouterLink>
  </p>
</template>

<style scoped>
.back-link { margin: 0 0 var(--s2); }
.back-link a {
  display: inline-flex;
  align-items: center;
  gap: var(--s1);
  min-height: var(--target);
  margin-left: calc(-1 * var(--s1));
  padding-right: var(--s2);
  color: var(--muted);
  text-decoration: none;
  font-weight: var(--fw-label);
}
.back-link a:hover { color: var(--ink); }
</style>
