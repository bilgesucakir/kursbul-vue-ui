<script setup lang="ts">
/**
 * Kaydettiklerim (docs/tabs/saved.md, API doc 17): the courses a USER saved, newest first, paged in the address (?page=2).
 * The heart on a row removes the course; the message at the top then offers "Geri al" and stays until the next action (nothing disappears
 * by itself). The API leaves out a saved course that is not public now, so every row here can be opened.
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { accountApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import type { Paged, SavedCourse } from '@/api/types'
import PriceText from '@/components/search/PriceText.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { session } from '@/auth/session'
import { useNotice } from '@/composables/useNotice'
import { usePage } from '@/composables/usePage'
import { usePageTitle } from '@/composables/usePageTitle'
import { formatDate } from '@/format'
import { errorMessage, t } from '@/i18n'
import { agesText, branchText, distanceText, placeText, scheduleSummary, waitInWords } from '@/search/courseText'
import { savedCourses } from '@/search/saved'

const route = useRoute()
const router = useRouter()
const page = usePage()
const { notice, show, clear } = useNotice()
usePageTitle(() => t.saved.title)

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
    status.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    loadError.value = e instanceof ApiError && e.status === 429 ? t.search.rateLimited(waitInWords(e.retryAfter)) : errorMessage(e)
    status.value = 'error'
  }
}
watch(() => route.fullPath, () => void load(), { immediate: true })

const items = computed(() => result.value?.items ?? [])

async function remove(entry: SavedCourse): Promise<void> {
  if (busy.value) return
  clear()
  undoable.value = null
  busy.value = entry.card.id
  try {
    await savedCourses.unsave(entry.card.id)
    if (result.value) {
      result.value = { ...result.value, items: result.value.items.filter((x) => x.card.id !== entry.card.id), totalElements: Math.max(0, result.value.totalElements - 1) }
    }
    undoable.value = { id: entry.card.id, name: entry.card.name }
    // The page emptied but more pages exist: show what is there now
    if (result.value && result.value.items.length === 0 && result.value.totalElements > 0) void load()
  } catch (e) {
    show('error', errorMessage(e))
  } finally {
    busy.value = null
  }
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
  <section class="saved">
    <h1>{{ t.saved.title }}</h1>
    <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />
    <PageMessage v-if="undoable" kind="info">
      <span data-test="removed">{{ removedMessage }}</span>
      <button type="button" class="btn quiet undo" :disabled="busy !== null" data-test="undo" @click="undo">{{ t.saved.undo }}</button>
    </PageMessage>

    <ErrorState v-if="status === 'error'" :message="loadError" @retry="load" />
    <SkeletonRows v-else-if="status === 'loading' && !result" :rows="5" photo />
    <template v-else-if="result">
      <EmptyState v-if="items.length === 0 && result.totalElements === 0" :title="t.saved.emptyTitle" :text="t.saved.emptyText">
        <RouterLink to="/courses" class="btn" data-test="find-courses">{{ t.saved.findCourses }}</RouterLink>
      </EmptyState>
      <template v-else>
        <p class="count" aria-live="polite">{{ t.saved.savedCount(result.totalElements) }}</p>
        <ul class="list" :aria-busy="status === 'loading'">
          <li v-for="entry in items" :key="entry.card.id" class="row" :data-course="entry.card.id">
            <div class="main">
              <h2 class="name"><RouterLink :to="`/courses/${entry.card.id}`">{{ entry.card.name }}</RouterLink></h2>
              <p class="meta where">
                <RouterLink :to="`/providers/${entry.card.provider.id}`" class="provider">{{ entry.card.provider.name }}</RouterLink>
                <span v-for="pl in placeText(entry.card)" :key="pl">{{ pl }}</span>
                <span v-if="distanceText(entry.card.distanceKm)">{{ distanceText(entry.card.distanceKm) }}</span>
              </p>
              <p class="meta">
                <span>{{ t.courses.types[entry.card.type] }}</span>
                <span v-if="branchText(entry.card)">{{ branchText(entry.card) }}</span>
                <span>{{ t.courses.formats[entry.card.lessonFormat] }}</span>
                <span v-if="agesText(entry.card)">{{ agesText(entry.card) }}</span>
                <span v-for="g in scheduleSummary(entry.card.schedule).groups" :key="g">{{ g }}</span>
              </p>
              <p class="muted when">{{ t.saved.savedAt(formatDate(entry.savedAt)) }}</p>
            </div>
            <div class="side">
              <PriceText :price="entry.card" />
              <button type="button" class="btn secondary small remove" :disabled="busy !== null" data-test="remove" @click="remove(entry)">
                <AppIcon name="heart-filled" /><span>{{ busy === entry.card.id ? t.saved.removing : t.saved.remove }}</span>
                <span class="visually-hidden">: {{ entry.card.name }}</span>
              </button>
            </div>
          </li>
        </ul>
        <PagerNav :total-pages="result.totalPages" />
      </template>
    </template>
  </section>
</template>

<style scoped>
.saved { padding-bottom: var(--s6); }
.count { margin: 0 0 var(--s2); font-weight: 600; }
.list { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
.row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--s2) var(--s4); align-items: start; padding: var(--s4) 0; border-bottom: 1px solid var(--line); }
.name { font-size: var(--fs-item); margin: 0 0 var(--s1); }
.meta { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--s4); margin: 0; }
.where { color: var(--muted); }
.provider { display: inline-flex; align-items: center; min-height: var(--target); }
.when { margin: var(--s1) 0 0; }
.side { display: grid; justify-items: end; gap: var(--s2); text-align: right; }
.remove { white-space: nowrap; }
.remove :deep(.icon) { color: var(--primary); }
.undo { margin-inline-start: var(--s3); }
@media (max-width: 599px) {
  .row { grid-template-columns: 1fr; }
  .side { justify-items: start; text-align: left; }
}
</style>
