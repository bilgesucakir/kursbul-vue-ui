<script setup lang="ts">
/**
 * One consent: its own checkbox (never pre-ticked), what is consented to, a link to the text (opens in a new tab so the form
 * is not lost) and the version of the text the person is shown. The error sits under the box.
 */
import type { RouteLocationRaw } from 'vue-router'
import { t } from '@/i18n'

const checked = defineModel<boolean>({ required: true })
defineProps<{ label: string; linkText: string; to: RouteLocationRaw | null; version: string | null; error?: string | null; note?: string }>()
</script>

<template>
  <div class="consent alert warning">
    <label class="check">
      <input v-model="checked" type="checkbox" :aria-invalid="error ? 'true' : undefined" />
      <span>{{ label }}</span>
    </label>
    <p v-if="linkText || version" class="text-link">
      <RouterLink v-if="to" :to="to" target="_blank" rel="noopener noreferrer" class="tap">{{ linkText }}</RouterLink>
      <span v-else>{{ linkText }}</span>
      <span v-if="version" class="muted"> {{ t.apply.versionOf(version) }}</span>
    </p>
    <p v-if="note" class="muted note">{{ note }}</p>
    <p v-if="error" class="err">{{ error }}</p>
  </div>
</template>

<style scoped>
/* A soft amber notice with the tick inside it */
.consent { margin: 0 0 var(--s3); padding: var(--s3) var(--s4); }
.consent .check { margin: 0; align-items: center; min-height: var(--target); }
.text-link, .note { margin: 0 0 var(--s1) calc(18px + var(--s2)); }
.text-link .muted { margin-left: var(--s2); }
.tap { display: inline-flex; align-items: center; min-height: var(--target); }
.err { margin: 0 0 var(--s1) calc(18px + var(--s2)); color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); }
</style>
