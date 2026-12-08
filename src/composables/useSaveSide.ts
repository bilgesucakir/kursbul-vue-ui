import { onMounted, watch } from 'vue'
import { session } from '@/auth/session'
import { heartMode, savedCourses } from '@/search/saved'

/**
 * For every page that shows hearts or the Başvur button: makes sure the account type is known (to tell a user from a manager)
 * and, for a verified user, that the saved ids are loaded once. Returns the mode (see `heartMode`).
 */
export function useSaveSide() {
  onMounted(() => {
    if (session.isAuthenticated.value) void session.ensureAccount()
  })
  watch(
    heartMode,
    (mode) => {
      if (mode === 'save') void savedCourses.ensureLoaded()
    },
    { immediate: true },
  )
  return heartMode
}
