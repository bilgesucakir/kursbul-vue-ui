<script setup lang="ts">
/**
 * The note of an admin action: a text area with "at most 500 characters, no personal data" and a counter.
 * Over 500 it shows an error (the dialog or form refuses to send; see src/admin/note.ts).
 * `team` says the provider's team will read the note (deactivate, unpublish, edits, plan switch).
 */
import { computed } from 'vue'
import FormField from '@/components/ui/FormField.vue'
import { NOTE_MAX, noteTooLong } from '@/admin/note'
import { t } from '@/i18n'

const model = defineModel<string>({ default: '' })
const props = withDefaults(defineProps<{ label?: string; optional?: boolean; team?: boolean; hint?: string }>(), {
  label: undefined,
  optional: true,
  team: false,
  hint: undefined,
})

const tooLong = computed(() => noteTooLong(model.value))
const left = computed(() => NOTE_MAX - model.value.trim().length)
const hint = computed(() => props.hint ?? (props.team ? t.admin.note.hintTeam : t.admin.note.hint))
</script>

<template>
  <FormField :label="label ?? t.admin.note.label" :optional="optional" :hint="hint" :error="tooLong ? t.admin.note.tooLong(NOTE_MAX) : null" width="full" v-slot="f">
    <textarea :id="f.id" v-model="model" rows="3" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="note" />
    <p class="muted counter" aria-live="off">{{ t.admin.note.left(left) }}</p>
  </FormField>
</template>

<style scoped>
.counter { margin: var(--s1) 0 0; }
</style>
