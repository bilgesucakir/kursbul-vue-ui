<script setup lang="ts">
/**
 * A file picker: a secondary button "Dosya seç" with the upload icon and the name of the chosen file ("Dosya seçilmedi" before).
 * The real <input type="file"> is visually hidden but stays in the tab order and shows the focus ring on the button, because the
 * button is its label. Attributes (id, data-test, aria-*) go to the input. The parent reads the file from the change event.
 */
import { computed } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { t } from '@/i18n'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ accept?: string; fileName?: string | null; disabled?: boolean }>()
const emit = defineEmits<{ change: [event: Event] }>()
const shown = computed(() => props.fileName || t.ui.noFileChosen)
</script>

<template>
  <div class="file-picker">
    <label class="btn secondary" :class="{ disabled }">
      <input v-bind="$attrs" class="visually-hidden" type="file" :accept="accept" :disabled="disabled" @change="emit('change', $event)" />
      <AppIcon name="upload" />{{ t.ui.chooseFile }}
    </label>
    <span class="name" :class="{ none: !fileName }" data-test="file-name">{{ shown }}</span>
  </div>
</template>

<style scoped>
.file-picker { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3); }
.file-picker label { position: relative; }
.file-picker label:has(input:focus-visible) { outline: var(--ring) solid var(--focus); outline-offset: var(--ring-offset); }
.file-picker label.disabled { opacity: 0.5; cursor: not-allowed; }
.name { min-width: 0; overflow-wrap: anywhere; }
.name.none { color: var(--muted); }
</style>
