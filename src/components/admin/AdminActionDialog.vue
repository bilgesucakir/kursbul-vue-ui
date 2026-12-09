<script setup lang="ts">
/**
 * The confirm step of every admin action that changes something (docs/admin-panel.md section 4): the shared ConfirmDialog
 * with a note field. Nothing is sent until "confirm" is pressed; a note over 500 characters is refused here (nothing is emitted).
 * `undoable` actions (suspend, take down) leave out "Bu işlem geri alınamaz."; deleting keeps it.
 * `confirm` carries the trimmed note ('' when empty). The parent shows the failure in `error` and keeps the dialog open.
 */
import { ref, watch } from 'vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import NoteField from './NoteField.vue'
import { noteTooLong } from '@/admin/note'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    text: string
    confirmLabel: string
    busy?: boolean
    undoable?: boolean
    /** The provider's team reads this note. */
    team?: boolean
    error?: string | null
  }>(),
  { busy: false, undoable: false, team: false, error: null },
)
const emit = defineEmits<{ confirm: [note: string]; cancel: [] }>()

const note = ref('')
watch(
  () => props.open,
  (o) => {
    if (o) note.value = ''
  },
)

function onConfirm(): void {
  if (noteTooLong(note.value)) return
  emit('confirm', note.value.trim())
}
</script>

<template>
  <ConfirmDialog :open="open" :title="title" :text="text" :confirm-label="confirmLabel" :busy="busy" :undoable="undoable" @confirm="onConfirm" @cancel="emit('cancel')">
    <NoteField v-model="note" :team="team" />
    <PageMessage kind="error" :message="error" />
  </ConfirmDialog>
</template>
