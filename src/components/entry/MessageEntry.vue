<script setup lang="ts">
/**
 * "Mesaj gönder" on a course page, a kurum page, an application and a course space (API doc 21): opens a new message to the
 * kurum at /messages/new?providerId=…&courseId=… (ids only, never text).
 *  - verified USER: a link to the new message;
 *  - signed out: a button that opens the sign-in prompt (Giriş yap goes to sign-in and then on to the new message);
 *  - unverified USER: a link to the verification page;
 *  - provider manager (or while the account type is unknown): nothing.
 * Where the page has no kurum id (an application, a course space) only the course id is given: the kurum is read once from
 * the public course page; a course that is not public leaves the button out.
 */
import { computed, ref, watch } from 'vue'
import { searchApi } from '@/api/search'
import AppIcon from '@/components/ui/AppIcon.vue'
import SignInPrompt from '@/components/entry/SignInPrompt.vue'
import { useSaveSide } from '@/composables/useSaveSide'
import { t } from '@/i18n'

/** `icon`: a paper plane before the words (the kurum page). */
const props = defineProps<{ providerId?: string | null; courseId?: string | null; icon?: boolean }>()

const mode = useSaveSide()
const found = ref<{ courseId: string; providerId: string } | null>(null)

const provider = computed(() => props.providerId || (found.value && found.value.courseId === props.courseId ? found.value.providerId : null))

watch(
  [mode, () => props.providerId, () => props.courseId],
  async ([m, pid, cid]) => {
    if (pid || !cid || (m !== 'save' && m !== 'verify')) return
    if (found.value?.courseId === cid) return
    try {
      const c = await searchApi.course(cid)
      if (props.courseId === cid) found.value = { courseId: cid, providerId: c.provider.id }
    } catch {
      // the button stays out
    }
  },
  { immediate: true },
)

const path = computed(() => {
  const q = new URLSearchParams()
  if (provider.value) q.set('providerId', provider.value)
  if (props.courseId) q.set('courseId', props.courseId)
  return `/messages/new?${q.toString()}`
})
const show = computed(() => !!provider.value && ['save', 'verify', 'login'].includes(mode.value))
const to = computed(() => (mode.value === 'verify' ? '/verify-email' : path.value))
const promptOpen = ref(false)
const hint = computed(() => (mode.value === 'login' ? t.chatEntry.signInToMessage : mode.value === 'verify' ? t.chatEntry.verifyToMessage : undefined))
</script>

<template>
  <template v-if="show && mode === 'login'">
    <button type="button" :class="['btn', 'contact', 'small', { 'with-icon': icon }]" :title="hint" aria-haspopup="dialog" data-test="message-entry" @click="promptOpen = true"><AppIcon v-if="icon" name="send" />{{ t.chatEntry.message }}</button>
    <SignInPrompt :open="promptOpen" action="message" :return-to="path" @close="promptOpen = false" />
  </template>
  <RouterLink v-else-if="show" :to="to" :class="['btn', 'contact', 'small', { 'with-icon': icon }]" :title="hint" data-test="message-entry"><AppIcon v-if="icon" name="send" />{{ t.chatEntry.message }}</RouterLink>
</template>

<style scoped>
.with-icon { gap: var(--s2); }
</style>
