<script setup lang="ts">
/**
 * The one "are you sure" in the app: deleting. A native <dialog> opened with showModal(), so focus stays
 * inside and Esc closes it. The title names the item, the text says what goes with it.
 * The parent owns `open` and reacts to `confirm` and `cancel`. The default slot holds an optional extra field (the reason of a rejection).
 */
import { onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { t } from '@/i18n'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    text: string
    confirmLabel?: string
    busy?: boolean
    /** Undoable actions (unlinking a login) leave out the "cannot be undone" line. */
    undoable?: boolean
    /** 'danger' (default): a filled red confirm button. 'primary': the confirm is the page's one filled blue button (a password asked, not a deletion). */
    tone?: 'danger' | 'primary'
  }>(),
  { confirmLabel: undefined, busy: false, undoable: false, tone: 'danger' },
)
const emit = defineEmits<{ confirm: []; cancel: [] }>()

const dialog = ref<HTMLDialogElement | null>(null)
const titleId = useId()
const textId = useId()

function sync(): void {
  const d = dialog.value
  if (!d) return
  if (props.open && !d.open) d.showModal()
  else if (!props.open && d.open) d.close()
}

onMounted(sync)
watch(() => props.open, sync)
onBeforeUnmount(() => {
  if (dialog.value?.open) dialog.value.close()
})

/** Esc: keep our own state in charge instead of letting the dialog close itself. */
function onCancel(e: Event): void {
  e.preventDefault()
  if (!props.busy) emit('cancel')
}

/** A click on the dark area (the dialog element itself, not its content) cancels. */
function onClick(e: MouseEvent): void {
  if (e.target === dialog.value && !props.busy) emit('cancel')
}
</script>

<template>
  <dialog
    ref="dialog"
    class="confirm"
    :aria-labelledby="titleId"
    :aria-describedby="textId"
    @cancel="onCancel"
    @click="onClick"
  >
    <div class="confirm-body">
    <h2 :id="titleId" class="confirm-title">{{ title }}</h2>
    <p :id="textId">{{ text }}</p>
    <slot />
    <p v-if="!undoable" class="confirm-warning">{{ t.dialog.irreversible }}</p>
    <div class="btn-row confirm-actions">
      <button type="button" :class="tone === 'primary' ? 'btn' : 'btn danger strong'" :disabled="busy" data-test="confirm" @click="emit('confirm')">
        {{ confirmLabel ?? t.dialog.delete }}
      </button>
      <button type="button" class="btn quiet" autofocus :disabled="busy" @click="emit('cancel')">
        {{ t.dialog.cancel }}
      </button>
    </div>
    </div>
  </dialog>
</template>

<style scoped>
.confirm {
  width: min(var(--w-form), calc(100% - 2 * var(--s4)));
  padding: 0;
  border: 0;
  border-radius: var(--card-radius);
  background: var(--raised);
  color: var(--ink);
  box-shadow: var(--shadow-pop);
}
.confirm-body { padding: var(--s5); }
.confirm::backdrop { background: var(--backdrop); }
.confirm-title { font-size: var(--fs-section); }
.confirm p { margin: 0 0 var(--s3); }
.confirm-warning { font-weight: var(--fw-strong); }
.confirm-actions { margin-top: var(--s5); }
</style>
