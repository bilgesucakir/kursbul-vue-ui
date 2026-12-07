<script setup lang="ts">
/** Inline parts of a legal text (bold, italic, code, links). Text goes through {{ }} only. */
import { resolveLink } from '@/legal/legalDocs'
import type { Inline } from '@/legal/markdown'

defineProps<{ parts: Inline[] }>()
</script>

<template>
  <template v-for="(p, i) in parts" :key="i">
    <template v-if="p.type === 'text'">{{ p.text }}</template>
    <strong v-else-if="p.type === 'strong'"><LegalInline :parts="p.children" /></strong>
    <em v-else-if="p.type === 'em'"><LegalInline :parts="p.children" /></em>
    <code v-else-if="p.type === 'code'">{{ p.text }}</code>
    <template v-else-if="p.type === 'link'">
      <RouterLink v-if="resolveLink(p.target).kind === 'internal'" :to="(resolveLink(p.target) as { path: string }).path">{{ p.text }}</RouterLink>
      <a
        v-else-if="resolveLink(p.target).kind === 'external'"
        :href="(resolveLink(p.target) as { href: string }).href"
        rel="noopener noreferrer"
        target="_blank"
      >{{ p.text }}</a>
      <template v-else>{{ p.text }}</template>
    </template>
  </template>
</template>
