<script setup lang="ts">
/**
 * Yeni mesaj (users only): /messages/new?providerId=&courseId= comes from "Mesaj gönder" on a kurum or course page.
 * The kurum (and course) name is read from the public pages, the user writes the first message, and `start` opens the
 * thread (or reuses the one that exists: that is fine and not mentioned). The text never goes into an address.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { userChatApi } from '@/api/chat'
import { searchApi } from '@/api/search'
import { chatErrorMessage } from '@/chat/errors'
import { charsLeft, checkBody, hueClass } from '@/chat/helpers'
import { MESSAGE_MAX } from '@/api/chat'
import type { ImageResponse } from '@/api/types'
import BackLink from '@/components/ui/BackLink.vue'
import CourtLines from '@/components/ui/CourtLines.vue'
import ProviderLogo from '@/components/ui/ProviderLogo.vue'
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
const providerLogo = ref<ImageResponse | null>(null)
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
  providerLogo.value = null
  courseName.value = ''
  try {
    const p = await searchApi.provider(providerId.value)
    if (mine !== token) return
    providerName.value = p.name
    providerLogo.value = p.logo ?? null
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
  <!-- Design 3.0 (route meta design3): navy band with the way back and the title; a centred card with the recipient and the message -->
  <div class="new-message d3-theme d3-page">
    <div class="band d3-band">
      <CourtLines class="court" />
      <div class="wrap">
        <BackLink to="/messages" :label="t.chat.backToList" />
        <h1>{{ t.chat.new.title }}</h1>
      </div>
    </div>

    <div class="wrap body">
      <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />

      <div class="pane">
        <EmptyState v-if="!providerId" :title="t.chat.new.missing" data-test="missing">
          <RouterLink class="btn secondary" to="/courses"><AppIcon name="search" />{{ t.chat.new.findCourses }}</RouterLink>
        </EmptyState>
        <SkeletonRows v-else-if="state === 'loading'" :rows="3" />
        <div v-else-if="state === 'unavailable' || state === 'error'">
          <RouterLink class="btn secondary" to="/courses"><AppIcon name="search" />{{ t.chat.new.findCourses }}</RouterLink>
        </div>
        <form v-else ref="form" class="form" novalidate @submit.prevent="send">
          <div class="recipient" :class="hueClass(providerId)">
            <ProviderLogo :name="providerName" :logo="providerLogo" />
            <div class="recipient-text">
              <p class="to" data-test="to">
                <span class="muted">{{ t.chat.new.to }}</span>
                <strong data-test="to-name">{{ providerName }}</strong>
              </p>
              <p v-if="courseName" class="to" data-test="to-course">
                <span class="muted">{{ t.chat.new.course }}</span>
                <strong>{{ courseName }}</strong>
              </p>
            </div>
          </div>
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
            <button type="submit" class="btn" :disabled="sending" data-test="new-send"><AppIcon name="send" />{{ sending ? t.chat.composer.sending : t.chat.composer.send }}</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.d3-page { background: var(--d3-page); color: var(--ink); padding-bottom: var(--gap-section); }
.wrap { max-width: var(--w-site); margin: 0 auto; padding-inline: var(--s4); }
.band { position: relative; overflow: hidden; background: var(--d3-band); color: var(--d3-on-band); padding: var(--s4) 0 var(--d3-band-bottom); }
.band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.court { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.08; pointer-events: none; color: var(--d3-on-band); }
.band .wrap { position: relative; }
.band :deep(a:focus-visible) { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); }
.band :deep(.back-link a) { color: var(--d3-on-band); font-weight: 700; }
h1 { margin: 0; font-size: var(--d3-fs-h1); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 1; color: var(--d3-on-band); }
.body { position: relative; margin-top: calc(-1 * var(--d3-overlap-phone)); }
.pane { max-width: var(--d3-w-new-message); margin: 0 auto; padding: var(--s5); border-radius: var(--d3-radius-card); background: var(--surface); }
.recipient { display: flex; align-items: center; gap: var(--s3); }
.recipient :deep(.provider-logo) { width: var(--d3-size-chat-logo); height: var(--d3-size-chat-logo); border-radius: var(--d3-radius-logo); }
.hue-0 { --hue: var(--d3-type-sports); }
.hue-1 { --hue: var(--d3-type-art); }
.hue-2 { --hue: var(--d3-type-music); }
.hue-3 { --hue: var(--d3-type-crafts); }
.hue-4 { --hue: var(--d3-type-education); }
.recipient :deep(.provider-logo.initials) { background: var(--hue, var(--d3-action)); color: var(--d3-on-type); font-weight: 900; }
.recipient-text { min-width: 0; }
.to { display: flex; gap: var(--s3); margin: 0; align-items: baseline; }
.to span { min-width: var(--s7); }
.to strong { font-weight: 900; overflow-wrap: anywhere; }
.form .field { margin-top: var(--s4); }
@media (min-width: 960px) {
  .body { margin-top: calc(-1 * var(--d3-overlap)); }
}
@media (max-width: 599px) {
  h1 { font-size: var(--d3-fs-h1-phone); }
}
</style>
