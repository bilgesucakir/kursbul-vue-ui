/**
 * The plan gate of the club management screens (API doc 27, 30 and 32): reads are open on every plan, writes need an entitlement
 * (STUDENT_MANAGEMENT for students and join codes, ATTENDANCE for Yoklama, DUES for Aidat, EQUIPMENT for Malzeme; Pro and the free period have them, Starter does not).
 * Before launch the API does not enforce limits (`enforce` false) and every kurum counts as Pro. The membership comes from the
 * same call the Üyelik page uses.
 */
import { computed, ref, watch } from 'vue'
import { providerApi } from '@/api/providers'
import type { Membership } from '@/api/types'
import { currentProvider } from './currentProvider'
import { canManageStudents } from './permissions'
import { useProviderId } from './useProviderId'

export const STUDENT_FEATURE = 'STUDENT_MANAGEMENT'
export const ATTENDANCE_FEATURE = 'ATTENDANCE'
export const DUES_FEATURE = 'DUES'
export const EQUIPMENT_FEATURE = 'EQUIPMENT'

/**
 * Does the plan include the feature? `null` (membership not known yet, or it could not be loaded) says yes: the screen stays usable
 * and the API's 403 PLAN_FEATURE_NOT_INCLUDED is the last word.
 */
export function featureIncluded(m: Membership | null, key: string): boolean {
  if (!m || !m.enforce) return true
  return m.entitlements.some((e) => e.key === key && e.enabled)
}

export function studentFeatureIncluded(m: Membership | null): boolean {
  return featureIncluded(m, STUDENT_FEATURE)
}

export function useFeaturePlan(key: string) {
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
  const planBlocked = computed(() => loaded.value && !featureIncluded(membership.value, key))
  /** The person may write: a manager of the kurum on a plan that includes the feature. */
  const canWrite = computed(() => canManageStudents(currentProvider.role.value) && !planBlocked.value)
  return { membership, loaded, planBlocked, canWrite, reload: load }
}

export function useStudentPlan() {
  return useFeaturePlan(STUDENT_FEATURE)
}

/** The plan gate of Yoklama: writes need ATTENDANCE; the list, one yoklama and the Excel file stay open. */
export function useAttendancePlan() {
  return useFeaturePlan(ATTENDANCE_FEATURE)
}

/** The plan gate of Aidat: record, bulk, several periods, correct and cancel need DUES; reads, the history, the totals and the Excel file stay open. */
export function useDuesPlan() {
  return useFeaturePlan(DUES_FEATURE)
}

/** The plan gate of Malzeme: every write (create, edit, delete, increase, adjust, give, take back, the upload) needs EQUIPMENT; the list, an item, the history, the template and the Excel file stay open. */
export function useEquipmentPlan() {
  return useFeaturePlan(EQUIPMENT_FEATURE)
}
