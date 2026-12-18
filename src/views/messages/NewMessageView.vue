<script setup lang="ts">
/**
 * Yeni mesaj (users only): /messages/new?providerId=&courseId= comes from "Mesaj gönder" on a kurum or course page.
 * The kurum (and course) name is read from the public pages, the user writes the first message, and `start` opens the
 * thread (or reuses the one that exists: that is fine and not mentioned). The text never goes into an address.
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { userChatApi } from '@/api/chat'
import { searchApi } from '@/api/search'
import { chatErrorMessage } from '@/chat/errors'
import { charsLeft, checkBody } from '@/chat/helpers'
import { MESSAGE_MAX } from '@/api/chat'
import BackLink from '@/components/ui/BackLink.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { session } from '@/auth/session'
import { useNotice } from '@/composables/useNotice'
import { usePageTitle } from '@/composables/usePageTitle'
import { errorMessage, t } from '@/i18n'

const route = useRoute()
const router = useRouter()
const { notice, show, clear, focusFirstError } = useNotice()
usePageTitle(() => t.chat.new.title)

const one = (v: unknown): string => String((Array.isArray(v) ? v[0] : v) ?? '').trim()
const providerId = computed(() => one(route.query.providerId))
const courseId = computed(() => one(route.query.courseId))

const providerName = ref('')
const courseName = ref('')
const state = ref<'loading' | 'ready' | 'unavailable' | 'error'>('loading')
const text = ref('')
const fieldError = ref<string | null>(null)
const sending = ref(false)
const form = ref<HTMLFormElement | null>(null)
let token = 0

async function lookup(): Promise<void> {
  if (!providerId.value) return
  const mine = ++token
  state.value = 'loading'
  providerName.value = ''
  courseName.value = ''
  try {
    const p = await searchApi.provider(providerId.value)
    if (mine !== token) return
    providerName.value = p.name
    if (courseId.value) {
      try {
        const c = await searchApi.course(courseId.value)
        // only a course of this kurum is offered
        if (mine === token && c.provider.id === providerId.value) courseName.value = c.name
      } catch {
        // the thread is then about the kurum alone
      }
    }
    if (mine !== token) return
    state.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    const code = (e as { code?: string }).code
    if (code === 'PROVIDER_NOT_FOUND' || (e as { status?: number }).status === 404) {
      show('error', t.chat.errors.PROVIDER_NOT_FOUND!)
      state.value = 'unavailable'
    } else {
      show('error', errorMessage(e))
      state.value = 'error'
    }
  }
}
watch(providerId, () => void lookup(), { immediate: true })

const left = computed(() => charsLeft(text.value))

async function send(): Promise<void> {
  const accountId = session.state.accountId
  if (!accountId || sending.value) return
  clear()
  const c = checkBody(text.value)
  if (!c.ok) {
    fieldError.value = c.error
    await focusFirstError(form.value)
    return
  }
  fieldError.value = null
  sending.value = true
  try {
    const conv = await userChatApi.start(accountId, { providerId: providerId.value, courseId: courseName.value ? courseId.value : null, body: c.body })
    await router.push(`/messages/${encodeURIComponent(conv.id)}`)
  } catch (e) {
    show('error', chatErrorMessage(e))
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <div class="new-message">
    <BackLink to="/messages" :label="t.chat.backToList" />
    <h1>{{ t.chat.new.title }}</h1>
    <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />

    <EmptyState v-if="!providerId" :title="t.chat.new.missing" data-test="missing">
      <RouterLink class="btn secondary" to="/courses">{{ t.chat.new.findCourses }}</RouterLink>
    </EmptyState>
    <SkeletonRows v-else-if="state === 'loading'" :rows="3" />
    <div v-else-if="state === 'unavailable' || state === 'error'">
      <RouterLink class="btn secondary" to="/courses">{{ t.chat.new.findCourses }}</RouterLink>
    </div>
    <form v-else ref="form" class="form" novalidate @submit.prevent="send">
      <p class="to" data-test="to">
        <span class="muted">{{ t.chat.new.to }}</span>
        <strong data-test="to-name">{{ providerName }}</strong>
      </p>
      <p v-if="courseName" class="to" data-test="to-course">
        <span class="muted">{{ t.chat.new.course }}</span>
        <strong>{{ courseName }}</strong>
      </p>
      <label class="field">
        <span>{{ t.chat.composer.label }}</span>
        <textarea
          v-model="text"
          rows="6"
          :disabled="sending"
          :aria-invalid="fieldError ? 'true' : undefined"
          data-test="new-body"
          @input="fieldError = null"
        />
        <span v-if="fieldError" class="hint field-error" role="alert" data-test="new-error">{{ fieldError }}</span>
        <span v-else-if="left !== null" class="hint" data-test="new-left">{{ left < 0 ? t.chat.composer.tooLong(MESSAGE_MAX) : t.chat.composer.left(left) }}</span>
      </label>
      <div class="btn-row">
        <button type="submit" class="btn" :disabled="sending" data-test="new-send">{{ sending ? t.chat.composer.sending : t.chat.composer.send }}</button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.form { max-width: var(--w-form); }
.to { display: flex; gap: var(--s3); margin: 0 0 var(--s2); align-items: baseline; }
.to span { min-width: var(--s7); }
.form .field { margin-top: var(--s4); }
</style>
