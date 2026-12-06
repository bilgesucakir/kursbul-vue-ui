import { computed } from 'vue'
import { useRoute } from 'vue-router'

/** The current page number (1, 2, ...) from the `page` query parameter. Anything that is not a positive whole number is 1. */
export function usePage() {
  const route = useRoute()
  return computed(() => {
    const raw = Array.isArray(route.query.page) ? route.query.page[0] : route.query.page
    const n = Number(raw)
    return Number.isInteger(n) && n >= 1 ? n : 1
  })
}
