<script setup lang="ts">
/**
 * A router link that marks the current page with aria-current="page".
 * By default a link is current for its own path and every path below it; `exact` limits it to the path itself.
 * `current` overrides the check (for tabs that differ only by query).
 */
import type { RouteLocationRaw } from 'vue-router'

// current must stay undefined when not given: Vue would otherwise turn a missing boolean prop into false.
withDefaults(defineProps<{ to: RouteLocationRaw; exact?: boolean; current?: boolean }>(), { current: undefined })
</script>

<template>
  <RouterLink v-slot="{ href, navigate, isActive, isExactActive }" :to="to" custom>
    <a
      :href="href"
      :aria-current="(current ?? (exact ? isExactActive : isActive)) ? 'page' : undefined"
      @click="navigate"
    >
      <slot />
    </a>
  </RouterLink>
</template>
