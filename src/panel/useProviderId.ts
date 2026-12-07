import { computed } from 'vue'
import { currentProvider } from './currentProvider'

/** The id of the kurum the panel is working on. The panel frame only shows a page once there is one (except /panel/new). */
export function useProviderId() {
  return computed(() => currentProvider.current.value?.id ?? null)
}
