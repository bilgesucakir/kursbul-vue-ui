<script setup lang="ts">
/**
 * The guest sign-in prompt: a signed-out visitor pressed Kaydet, Mesaj gönder or Başvur. Says what needs an account
 * ("Kursa başvurmak için giriş yapmanız gerekiyor.") with two buttons: Giriş yap (to sign-in, coming back to `returnTo`
 * afterwards) and Vazgeç (stay on the page). Built on the shared ConfirmDialog, so focus, Esc and the backdrop click behave
 * the same as every other dialog. The parent owns `open`.
 */
import { useRouter } from 'vue-router'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import { loginLocation } from '@/auth/returnPath'
import { t } from '@/i18n'

export type GuestAction = 'save' | 'message' | 'apply'

const props = defineProps<{ open: boolean; action: GuestAction; returnTo: string }>()
const emit = defineEmits<{ close: [] }>()

const router = useRouter()

function signIn(): void {
  emit('close')
  void router.push(loginLocation(props.returnTo))
}
</script>

<template>
  <ConfirmDialog
    :open="open"
    :title="t.signInPrompt.title"
    :text="t.signInPrompt[action]"
    :confirm-label="t.signInPrompt.signIn"
    tone="primary"
    undoable
    data-test="sign-in-prompt"
    @confirm="signIn"
    @cancel="emit('close')"
  />
</template>
