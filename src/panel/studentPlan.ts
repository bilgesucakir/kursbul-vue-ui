/**
 * The plan gate of the student screens (API doc 27 and 30): reads are open on every plan, writes need the entitlement
 * STUDENT_MANAGEMENT (Pro and the free period; not Starter). Before launch the API does not enforce limits
 * (`enforce` false) and every kurum counts as Pro. The membership comes from the same call the Üyelik page uses.
 */
import { computed, ref, watch } from 'vue'
import { providerApi } from '@/api/providers'
import type { Membership } from '@/api/types'
import { currentProvider } from './currentProvider'
import { canManageStudents } from './permissions'
import { useProviderId } from './useProviderId'

export const STUDENT_FEATURE = 'STUDENT_MANAGEMENT'

/**
 * Does the plan allow writes? `null` (membership not known yet, or it could not be loaded) says yes: the screen stays usable
 * and the API's 403 PLAN_FEATURE_NOT_INCLUDED is the last word.
 */
export function studentFeatureIncluded(m: Membership | null): boolean {
  if (!m || !m.enforce) return true
  return m.entitlements.some((e) => e.key === STUDENT_FEATURE && e.enabled)
}

export function useStudentPlan() {
  const pid = useProviderId()
  const membership = ref<Membership | null>(null)
  const loaded = ref(false)

  async function load(): Promise<void> {
    const id = pid.value
    if (!id) return
    try {
      membership.value = await providerApi.membership(id)
    } catch {
      membership.value = null // unknown: do not block, the API decides
    }
    loaded.value = true
  }
  watch(pid, () => void load(), { immediate: true })

  /** The plan itself lacks the feature (only true once the membership is known). */
  const planBlocked = computed(() => loaded.value && !studentFeatureIncluded(membership.value))
  /** The person may write: a manager of the kurum on a plan that includes the feature. */
  const canWrite = computed(() => canManageStudents(currentProvider.role.value) && !planBlocked.value)
  return { membership, loaded, planBlocked, canWrite, reload: load }
}
