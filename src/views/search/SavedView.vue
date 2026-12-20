<script setup lang="ts">
/**
 * Kaydettiklerim (docs/tabs/saved.md, API doc 17): the courses a USER saved, newest first, paged in the address (?page=2).
 * Design 3.0: the navy band with the title and the count, the rows are the same CourseRowD3 as in Kurs ara. The heart on a row removes the
 * course; the message at the top then offers "Geri al" and stays until the next action (nothing disappears by itself). The API leaves out a
 * saved course that is not public now, so every row here can be opened. (No type filter: it would fight the paging, which the server does.)
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { accountApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import type { Paged, SavedCourse } from '@/api/types'
import CourseRowD3 from '@/components/search/CourseRowD3.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import CourtLines from '@/components/ui/CourtLines.vue'
import { session } from '@/auth/session'
import { useNotice } from '@/composables/useNotice'
import { usePage } from '@/composables/usePage'
import { useSaveSide } from '@/composables/useSaveSide'
import { usePageTitle } from '@/composables/usePageTitle'
import { errorMessage, t } from '@/i18n'
import { waitInWords } from '@/search/courseText'
import { savedCourses } from '@/search/saved'

const route = useRoute()
const router = useRouter()
const page = usePage()
const { notice, show, clear } = useNotice()
usePageTitle(() => t.saved.title)
useSaveSide()

const result = ref<Paged<SavedCourse> | null>(null)
const status = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
/** The course that was just removed, for "Geri al". */
const undoable = ref<{ id: string; name: string } | null>(null)
const busy = ref<string | null>(null)
let token = 0

async function load(): Promise<void> {
  const id = session.state.accountId
  if (!id) return
  const mine = ++token
  status.value = 'loading'
  try {
    const res = await accountApi.savedCourses(id, page.value)
    if (mine !== token) return
    // A page past the end (an old link, or the last row of the last page was removed): go to the last page that exists
    if (res.items.length === 0 && page.value > 1 && res.totalPages > 0) {
      void router.replace({ path: route.path, query: { ...route.query, page: res.totalPages > 1 ? String(res.totalPages) : undefined } })
      return
    }
    result.value = res
    // Every row here is saved: the hearts must show it even before the id list has arrived
    savedCourses.markSaved(res.items.map((x) => x.card.id))
    status.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    loadError.value = e instanceof ApiError && e.status === 429 ? t.search.rateLimited(waitInWords(e.retryAfter)) : errorMessage(e)
    status.value = 'error'
  }
}
watch(() => route.fullPath, () => void load(), { immediate: true })

const items = computed(() => result.value?.items ?? [])

/** The heart of a row already took the course off the server (or failed, then `failed` shows the words): the row goes and "Geri al" appears. */
function onHeart(entry: SavedCourse, saved: boolean): void {
  if (saved) return
  clear()
  if (result.value) {
    result.value = { ...result.value, items: result.value.items.filter((x) => x.card.id !== entry.card.id), totalElements: Math.max(0, result.value.totalElements - 1) }
  }
  undoable.value = { id: entry.card.id, name: entry.card.name }
  // The page emptied but more pages exist: show what is there now
  if (result.value && result.value.items.length === 0 && result.value.totalElements > 0) void load()
}

function onFailed(text: string): void {
  show('error', text)
}

async function undo(): Promise<void> {
  const u = undoable.value
  if (!u || busy.value) return
  busy.value = u.id
  clear()
  try {
    await savedCourses.save(u.id)
    undoable.value = null
    show('success', t.saved.restored(u.name))
    await load()
  } catch (e) {
    show('error', errorMessage(e))
  } finally {
    busy.value = null
  }
}

const removedMessage = computed(() => (undoable.value ? t.saved.removed(undoable.value.name) : null))
</script>

<template>
  <div class="d3-theme d3-page">
    <div class="band d3-band">
      <CourtLines class="court" />
      <div class="wrap band-row">
        <h1>
          {{ t.saved.title }}
          <span v-if="result && result.totalElements > 0" class="count" data-test="count">({{ t.saved.savedCount(result.totalElements) }})</span>
        </h1>
      </div>
    </div>

    <div class="wrap body">
      <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />
      <PageMessage v-if="undoable" kind="info" sticky>
        <span data-test="removed">{{ removedMessage }}</span>
        <button type="button" class="btn quiet undo" :disabled="busy !== null" data-test="undo" @click="undo">{{ t.saved.undo }}</button>
      </PageMessage>

      <ErrorState v-if="status === 'error'" :message="loadError" @retry="load" />
      <SkeletonRows v-else-if="status === 'loading' && !result" :rows="5" />
      <template v-else-if="result">
        <div v-if="items.length === 0 && result.totalElements === 0" class="empty-wrap" data-test="empty">
          <span class="empty-icon" aria-hidden="true"><AppIcon name="heart-filled" /></span>
          <p class="empty-title">{{ t.saved.emptyTitle }}</p>
          <p class="empty-text">{{ t.saved.emptyText }}</p>
          <RouterLink to="/courses" class="btn" data-test="find-courses">{{ t.saved.findCourses }}</RouterLink>
        </div>
        <div v-else class="results">
          <ul class="list" :aria-busy="status === 'loading'">
            <CourseRowD3 v-for="entry in items" :key="entry.card.id" :card="entry.card" @failed="onFailed" @changed="onHeart(entry, $event)" />
          </ul>
          <PagerNav :total-pages="result.totalPages" />
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
/* Design 3.0 (tokens.css --d3-*): the band and the card over it are the same as on the other finished pages */
.d3-theme.d3-page { background: var(--d3-page); color: var(--ink); padding-bottom: var(--gap-section); min-height: 100%; }
.wrap { max-width: var(--w-site); margin: 0 auto; padding-inline: var(--s4); }
.band { position: relative; overflow: hidden; background: var(--d3-band); color: var(--d3-on-band); padding: var(--s6) 0 calc(var(--d3-band-bottom) + var(--s4)); }
.band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.court { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.08; pointer-events: none; color: var(--d3-on-band); }
.band .wrap { position: relative; }
.band-row { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--s2) var(--s4); }
h1 { margin: 0; font-size: var(--d3-fs-h1); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 1; color: var(--d3-on-band); }
.count { font-size: var(--fs-text); font-weight: 400; letter-spacing: normal; color: var(--d3-on-band); opacity: 0.7; }
.body { position: relative; margin-top: calc(-1 * var(--d3-overlap-phone)); }
.results { min-width: 0; background: var(--surface); border-radius: var(--d3-radius-card); padding: var(--s3) var(--s3) var(--s5); }
.list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--s1); }
.results :deep(.pager) { padding-top: var(--s4); }
.undo { margin-inline-start: var(--s3); }
.empty-wrap { display: grid; justify-items: center; gap: var(--s3); padding: var(--s6) var(--s4); border-radius: var(--d3-radius-card); background: var(--surface); text-align: center; }
.empty-icon { display: grid; place-items: center; width: var(--d3-size-empty-icon); height: var(--d3-size-empty-icon); border-radius: 50%; background: color-mix(in srgb, var(--d3-saved) 14%, transparent); color: var(--d3-saved); }
.empty-icon :deep(svg) { width: var(--d3-size-kind-icon); height: var(--d3-size-kind-icon); }
.empty-title { margin: 0; font-size: var(--d3-fs-lead); font-weight: 800; }
.empty-text { margin: 0; color: var(--muted); }

@media (min-width: 960px) {
  .body { margin-top: calc(-1 * var(--d3-overlap)); }
  .results { padding-inline: var(--s4); }
}
@media (max-width: 599px) {
  h1 { font-size: var(--d3-fs-h1-phone); }
  .band-row { align-items: flex-start; }
}
</style>
