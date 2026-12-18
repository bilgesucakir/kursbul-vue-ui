<script setup lang="ts">
/**
 * One consent: its own checkbox (never pre-ticked) and the sentence the person agrees to. The name of the legal text inside
 * the sentence is the link to it ("Aydınlatma Metni’ni okudum." with "Aydınlatma Metni" as the link; opens in a new tab so the
 * form is not lost). No version is shown on the form (the version is sent with the request). When the sentence does not
 * contain the name, the link sits on its own line under it. The error sits under the box.
 */
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

const checked = defineModel<boolean>({ required: true })
const props = defineProps<{ label: string; linkText: string; to: RouteLocationRaw | null; error?: string | null; note?: string }>()

/** The sentence cut around the link text: before, the text itself, after. Null when the link is not part of the sentence. */
const parts = computed<{ before: string; after: string } | null>(() => {
  if (!props.linkText || !props.to) return null
  const at = props.label.indexOf(props.linkText)
  if (at < 0) return null
  return { before: props.label.slice(0, at), after: props.label.slice(at + props.linkText.length) }
})
</script>

<template>
  <div class="consent alert warning">
    <label class="check">
      <input v-model="checked" type="checkbox" :aria-invalid="error ? 'true' : undefined" />
      <span v-if="parts">{{ parts.before }}<RouterLink :to="to!" target="_blank" rel="noopener noreferrer" data-test="consent-link">{{ linkText }}</RouterLink>{{ parts.after }}</span>
      <span v-else>{{ label }}</span>
    </label>
    <p v-if="linkText && !parts" class="text-link">
      <RouterLink v-if="to" :to="to" target="_blank" rel="noopener noreferrer" class="tap">{{ linkText }}</RouterLink>
      <span v-else>{{ linkText }}</span>
    </p>
    <p v-if="note" class="muted note">{{ note }}</p>
    <p v-if="error" class="err">{{ error }}</p>
  </div>
</template>

<style scoped>
/* A soft amber notice with the tick inside it */
.consent { margin: 0 0 var(--s3); padding: var(--s3) var(--s4); }
.consent .check { margin: 0; align-items: center; min-height: var(--target); }
.text-link, .note { margin: 0 0 var(--s1) calc(var(--size-check) + var(--s2)); }
.tap { display: inline-flex; align-items: center; min-height: var(--target); }
.err { margin: var(--s2) 0 var(--s1) calc(var(--size-check) + var(--s2)); color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); }
</style>
