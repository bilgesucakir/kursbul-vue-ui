/**
 * The ids of the courses the signed-in USER has saved (API doc 17 `.../saved-courses/ids`), for the hearts on result rows
 * and the course page. Read once per visit (per signed-in account) and then kept up to date here after each save or removal.
 * Memory only: nothing is written to the browser's storage. The public search has no "saved" flag by design, so the page
 * asks for the ids itself.
 */
import { computed, reactive } from 'vue'
import { accountApi } from '@/api/auth'
import { session } from '@/auth/session'

const state = reactive({
  /** The account the ids belong to. Ids of another account are never used. */
  ownerId: null as string | null,
  ids: [] as string[],
  loaded: false,
})

let inflight: { id: string; promise: Promise<void> } | null = null

function mine(): boolean {
  return state.ownerId !== null && state.ownerId === session.state.accountId
}

function adopt(id: string): void {
  if (state.ownerId !== id) {
    state.ownerId = id
    state.ids = []
    state.loaded = false
  }
}

export const savedCourses = {
  state,

  isSaved(courseId: string): boolean {
    return mine() && state.ids.includes(courseId)
  },

  /** Loads the ids once. A failed read is not fatal (hearts show as not saved) and is tried again by the next page. */
  ensureLoaded(): Promise<void> {
    const id = session.state.accountId
    if (!id) return Promise.resolve()
    if (state.ownerId === id && state.loaded) return Promise.resolve()
    if (inflight?.id === id) return inflight.promise
    const promise = (async () => {
      try {
        const res = await accountApi.savedCourseIds(id)
        if (session.state.accountId !== id) return
        adopt(id)
        state.ids = [...res.courseIds]
        state.loaded = true
      } catch {
        // not fatal
      } finally {
        if (inflight?.id === id) inflight = null
      }
    })()
    inflight = { id, promise }
    return promise
  },

  /** PUT, then the id joins the list. The error (ApiError) goes to the caller, who shows it in words. */
  async save(courseId: string): Promise<void> {
    const id = session.state.accountId
    if (!id) return
    await accountApi.saveCourse(id, courseId)
    adopt(id)
    if (!state.ids.includes(courseId)) state.ids = [courseId, ...state.ids]
  },

  async unsave(courseId: string): Promise<void> {
    const id = session.state.accountId
    if (!id) return
    await accountApi.unsaveCourse(id, courseId)
    adopt(id)
    state.ids = state.ids.filter((x) => x !== courseId)
  },

  /** The Kaydettiklerim page knows these courses are saved (the server just said so): the hearts show filled even before the id list arrived. */
  markSaved(courseIds: string[]): void {
    const id = session.state.accountId
    if (!id) return
    adopt(id)
    const missing = courseIds.filter((x) => !state.ids.includes(x))
    if (missing.length > 0) state.ids = [...state.ids, ...missing]
  },

  /** For tests. */
  reset(): void {
    state.ownerId = null
    state.ids = []
    state.loaded = false
    inflight = null
  },
}

export type HeartMode = 'save' | 'login' | 'verify' | 'none' | 'wait'

/**
 * What the heart and the Başvur button do for the person looking at the page (UX only, the API decides):
 *  - signed out: `login` (leads to sign-in and back);
 *  - signed in, account type not known yet: `wait` (nothing shown for a moment);
 *  - a provider manager or an admin: `none` (no heart, no Başvur);
 *  - a USER with an unverified email: `verify`;
 *  - a verified USER: `save`.
 */
export const heartMode = computed<HeartMode>(() => {
  if (!session.isAuthenticated.value) return 'login'
  const type = session.state.accountType
  if (type === null) return 'wait'
  if (type !== 'USER') return 'none'
  return session.isVerified.value ? 'save' : 'verify'
})
