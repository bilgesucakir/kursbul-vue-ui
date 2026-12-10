<script setup lang="ts">
/**
 * The question that comes after a button on the account pages ("Kod gönder", "Hesabı sil"): the current password, or, for an
 * account without one, the 6-digit code that was mailed. A ConfirmDialog (native <dialog>, focus stays inside, Esc cancels)
 * with one field. The field is empty every time it opens, takes the focus, and Enter confirms. Nothing typed here is kept: the
 * value is handed to the parent in `confirm` and cleared when the dialog closes.
 */
import { nextTick, ref, watch } from 'vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import FormField from '@/components/ui/FormField.vue'
import { t } from '@/i18n'

const props = withDefaults(
  defineProps<{
    open: boolean
    kind: 'password' | 'code'
    title: string
    text: string
    confirmLabel: string
    busy?: boolean
    tone?: 'danger' | 'primary'
    /** A deletion keeps the "cannot be undone" line. */
    undoable?: boolean
  }>(),
  { busy: false, tone: 'primary', undoable: true },
)
const emit = defineEmits<{ confirm: [value: string]; cancel: [] }>()

const value = ref('')
const error = ref<string | null>(null)
const root = ref<HTMLElement | null>(null)

watch(
  () => props.open,
  async (now) => {
    value.value = ''
    error.value = null
    if (!now) return
    await nextTick()
    root.value?.querySelector<HTMLInputElement>('input')?.focus()
  },
)

function submit(): void {
  if (props.busy) return
  const v = value.value.trim()
  if (props.kind === 'password') {
    if (!value.value) {
      error.value = t.account.password.currentRequired
      return
    }
    emit('confirm', value.value)
  } else {
    if (!/^[0-9]{6}$/.test(v)) {
      error.value = t.account.delete.codeRequired
      return
    }
    emit('confirm', v)
  }
}
</script>

<template>
  <ConfirmDialog :open="open" :title="title" :text="text" :confirm-label="confirmLabel" :busy="busy" :tone="tone" :undoable="undoable" @confirm="submit" @cancel="emit('cancel')">
    <div ref="root" class="reauth">
      <FormField :label="kind === 'password' ? t.account.password.current : t.common.code" :error="error" v-slot="f">
        <input
          v-if="kind === 'password'"
          :id="f.id"
          v-model="value"
          type="password"
          name="current-password"
          autocomplete="current-password"
          maxlength="128"
          :aria-describedby="f.describedby"
          :aria-invalid="f.invalid"
          data-test="reauth-input"
          @keydown.enter.prevent="submit"
        />
        <input
          v-else
          :id="f.id"
          v-model="value"
          class="code-input"
          type="text"
          name="verification-code"
          inputmode="numeric"
          autocomplete="one-time-code"
          maxlength="6"
          :aria-describedby="f.describedby"
          :aria-invalid="f.invalid"
          data-test="reauth-input"
          @keydown.enter.prevent="submit"
        />
      </FormField>
      <slot />
    </div>
  </ConfirmDialog>
</template>

<style scoped>
.reauth :deep(.form-field) { margin-bottom: var(--s3); }
</style>
