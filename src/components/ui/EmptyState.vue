<script setup lang="ts">
/** Says why a list is empty and offers the one next step (the default slot, usually a button). */
withDefaults(defineProps<{ title: string; text?: string; level?: 1 | 2 | 3 }>(), { level: 2 })
</script>

<template>
  <div class="empty">
    <component :is="`h${level}`" class="empty-title">{{ title }}</component>
    <p v-if="text" class="empty-text">{{ text }}</p>
    <div v-if="$slots.default" class="empty-action"><slot /></div>
  </div>
</template>

<style scoped>
.empty { max-width: var(--w-text); padding: var(--s5) 0; }
.empty-title { font-size: var(--fs-item); margin-bottom: var(--s2); }
.empty-text { margin: 0 0 var(--s4); color: var(--muted); }
</style>
