/**
 * The number of new applications (nobody of the kurum has opened them yet) for the count next to Başvurular in the panel menu.
 * The API has no count endpoint: it is the `totalElements` of the `unseen=true` list read with one row. Memory only.
 * A failed read leaves no number (the menu shows nothing rather than a wrong one).
 */
import { reactive } from 'vue'
import { providerApplicationApi } from '@/api/applications'

const state = reactive({ unseen: null as number | null })
let token = 0

export const applicationCount = {
  state,

  /** Reads the number for this kurum. Several calls at once: the last one wins. */
  async refresh(providerId: string | null): Promise<void> {
    const mine = ++token
    if (!providerId) {
      state.unseen = null
      return
    }
    try {
      const page = await providerApplicationApi.list(providerId, { unseen: true, size: 1 })
      if (mine === token) state.unseen = page.totalElements
    } catch {
      if (mine === token) state.unseen = null
    }
  },

  reset(): void {
    token++
    state.unseen = null
  },
}
