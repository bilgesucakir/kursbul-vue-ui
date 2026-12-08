<script setup lang="ts">
/**
 * The heart (docs/tabs/saved.md). A real button with the state in words and in aria-pressed ("Kaydet" / "Kaydedildi").
 *  - verified USER: saves and removes (PUT / DELETE), updates the shared list of saved ids;
 *  - signed out: a link to sign-in that brings the person back to this page;
 *  - unverified USER: a link to the verification page;
 *  - provider manager (or while the account type is unknown): nothing.
 * A failure (limit, too many requests, network) is not shown here: it goes up as `failed` text for the page's message at the top.
 */
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import { loginLocation } from '@/auth/returnPath'
import { errorMessage, t } from '@/i18n'
import { heartMode, savedCourses } from '@/search/saved'

const props = defineProps<{ courseId: string; courseName: string }>()
const emit = defineEmits<{ failed: [text: string]; changed: [saved: boolean] }>()

const route = useRoute()
const busy = ref(false)
const saved = computed(() => savedCourses.isSaved(props.courseId))
const login = computed(() => loginLocation(route.fullPath))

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
    :class="['btn', 'secondary', 'small', 'heart', { on: saved }]"
    :aria-pressed="saved"
    :aria-busy="busy"
    :disabled="busy"
    data-test="heart"
    @click="toggle"
  >
    <AppIcon :name="saved ? 'heart-filled' : 'heart'" />
    <span>{{ saved ? t.saved.saved : t.saved.save }}</span>
    <span class="visually-hidden">: {{ courseName }}</span>
  </button>
  <RouterLink
    v-else-if="heartMode === 'login'"
    :to="login"
    class="btn secondary small heart"
    :title="t.saved.signInToSave"
    data-test="heart-login"
  >
    <AppIcon name="heart" />
    <span>{{ t.saved.save }}</span>
    <span class="visually-hidden">: {{ courseName }}. {{ t.saved.signInToSave }}</span>
  </RouterLink>
  <RouterLink
    v-else-if="heartMode === 'verify'"
    to="/verify-email"
    class="btn secondary small heart"
    :title="t.saved.verifyToSave"
    data-test="heart-verify"
  >
    <AppIcon name="heart" />
    <span>{{ t.saved.save }}</span>
    <span class="visually-hidden">: {{ courseName }}. {{ t.saved.verifyToSave }}</span>
  </RouterLink>
</template>

<style scoped>
.heart { white-space: nowrap; }
.heart.on { background: var(--primary-soft); }
</style>
