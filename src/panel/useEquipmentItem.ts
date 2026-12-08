/**
 * Loads the item of a Malzeme page (`/panel/equipment/:itemId/...`) and keeps its state: loading, ready, an error with "Tekrar dene",
 * or missing (404). `load(true)` reloads without going back to the loading state (after a save).
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ApiError } from '@/api/client'
import { equipmentApi } from '@/api/equipment'
import type { EquipmentItem } from '@/api/types'
import { errorMessage } from '@/i18n'
import { useProviderId } from './useProviderId'

export function useEquipmentItem() {
  const route = useRoute()
  const pid = useProviderId()
  const itemId = computed(() => (typeof route.params.itemId === 'string' ? route.params.itemId : ''))
  const item = ref<EquipmentItem | null>(null)
  const status = ref<'loading' | 'ready' | 'error' | 'missing'>('loading')
  const loadError = ref<string | null>(null)
  let token = 0

  async function load(keep = false): Promise<void> {
    const id = pid.value
    if (!id || !itemId.value) return
    const mine = ++token
    if (!keep) status.value = 'loading'
    try {
      const res = await equipmentApi.get(id, itemId.value)
      if (mine !== token) return
      item.value = res
      status.value = 'ready'
    } catch (e) {
      if (mine !== token) return
      if (e instanceof ApiError && e.status === 404) status.value = 'missing'
      else {
        loadError.value = errorMessage(e)
        status.value = 'error'
      }
    }
  }
  onMounted(() => void load())
  watch([pid, itemId], () => void load())
  return { pid, itemId, item, status, loadError, load }
}
