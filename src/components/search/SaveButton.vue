<script setup lang="ts">
/**
 * The heart (docs/tabs/saved.md). A real button with the state in words and in aria-pressed ("Kaydet" / "Kaydedildi").
 *  - verified USER: saves and removes (PUT / DELETE), updates the shared list of saved ids;
 *  - signed out: a button that opens the sign-in prompt (Giriş yap brings the person back to this page, Vazgeç stays);
 *  - unverified USER: a link to the verification page;
 *  - provider manager (or while the account type is unknown): nothing.
 * A failure (limit, too many requests, network) is not shown here: it goes up as `failed` text for the page's message at the top.
 */
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import SignInPrompt from '@/components/entry/SignInPrompt.vue'
import { errorMessage, t } from '@/i18n'
import { heartMode, savedCourses } from '@/search/saved'

/** `compact`: only the heart is seen (the words stay for screen readers); used on a result card. */
/** `square`: a square icon-only button of the one button size (the course decision card). */
const props = defineProps<{ courseId: string; courseName: string; compact?: boolean; square?: boolean }>()
const emit = defineEmits<{ failed: [text: string]; changed: [saved: boolean] }>()

const route = useRoute()
const iconOnly = computed(() => !!props.compact || !!props.square)
const cls = (on: boolean): (string | Record<string, boolean>)[] => ['btn', props.compact ? 'quiet' : 'secondary', 'heart', { icon: !!props.square, on: on && !!saved.value, round: !!props.compact }]
const busy = ref(false)
const saved = computed(() => savedCourses.isSaved(props.courseId))
const promptOpen = ref(false)

async function toggle(): Promise<void> {
  if (busy.value) return
  busy.value = true
  const wasSaved = saved.value
  try {
    if (wasSaved) await savedCourses.unsave(props.courseId)
    else await savedCourses.save(props.courseId)
    emit('changed', !wasSaved)
  } catch (e) {
    emit('failed', errorMessage(e))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <button
    v-if="heartMode === 'save'"
    type="button"
    :class="cls(true)"
    :aria-pressed="saved"
    :aria-busy="busy"
    :disabled="busy"
    data-test="heart"
    @click="toggle"
  >
    <AppIcon :name="saved ? 'heart-filled' : 'heart'" />
    <span :class="{ 'visually-hidden': iconOnly }">{{ saved ? t.saved.saved : t.saved.save }}</span>
    <span class="visually-hidden">: {{ courseName }}</span>
  </button>
  <template v-else-if="heartMode === 'login'">
    <button
      type="button"
      :class="cls(false)"
      :title="t.saved.signInToSave"
      aria-haspopup="dialog"
      data-test="heart-login"
      @click="promptOpen = true"
    >
      <AppIcon name="heart" />
      <span :class="{ 'visually-hidden': iconOnly }">{{ t.saved.save }}</span>
      <span class="visually-hidden">: {{ courseName }}. {{ t.saved.signInToSave }}</span>
    </button>
    <SignInPrompt :open="promptOpen" action="save" :return-to="route.fullPath" @close="promptOpen = false" />
  </template>
  <RouterLink
    v-else-if="heartMode === 'verify'"
    to="/verify-email"
    :class="cls(false)"
    :title="t.saved.verifyToSave"
    data-test="heart-verify"
  >
    <AppIcon name="heart" />
    <span :class="{ 'visually-hidden': iconOnly }">{{ t.saved.save }}</span>
    <span class="visually-hidden">: {{ courseName }}. {{ t.saved.verifyToSave }}</span>
  </RouterLink>
</template>

<style scoped>
.heart { white-space: nowrap; }
.heart.on { background: var(--primary-soft); }
/* On a card: a round heart, no word */
.heart.round { width: calc(var(--target) + var(--s3)); height: calc(var(--target) + var(--s3)); padding: 0; border-radius: 50%; color: var(--faint); }
.heart.round :deep(.icon) { width: var(--icon-l); height: var(--icon-l); }
.heart.round:hover:not(:disabled) { background: var(--field); color: var(--ink); }
.heart.round.on { background: none; color: var(--saved, var(--primary)); } /* Design 3.0 (.d3-theme): the saved heart is coral */
</style>
