/**
 * Which panel pages the open kurum's plan shows (owner 2026-12-23: a Başlangıç kurum does not see the Pro pages at all, not even read only).
 * One store for the panel: the membership of the selected kurum, read when the kurum changes (the same call as the Üyelik page).
 *
 * A page is hidden when its feature is not in the plan:
 * - the plan is Başlangıç (`planCode` STARTER): hidden by the static list (planFeatures.ts, API doc 27), also while the API does not
 *   enforce the rules yet (before launch every kurum gets the Pro entitlements, but `planCode` still says which plan it has);
 * - any other plan while the rules are enforced: hidden when the API says the entitlement is off (a kurum with no membership).
 * Unknown (not loaded yet, or the call failed): nothing is hidden; the API's 403 PLAN_FEATURE_NOT_INCLUDED stays the last word.
 */
import { computed, reactive, watch } from 'vue'
import { providerApi } from '@/api/providers'
import type { Membership } from '@/api/types'
import { currentProvider } from './currentProvider'
import { PLAN_FEATURES } from './planFeatures'

const state = reactive<{ providerId: string | null; membership: Membership | null }>({ providerId: null, membership: null })
let token = 0

async function load(providerId: string | null): Promise<void> {
  const mine = ++token
  state.providerId = providerId
  state.membership = null
  if (!providerId) return
  try {
    const m = await providerApi.membership(providerId)
    if (mine === token) state.membership = m
  } catch {
    // unknown: show everything, the API decides
  }
}

watch(() => currentProvider.current.value?.id ?? null, (id) => void load(id), { immediate: true })

/** The plan says no to this feature (false while the membership is unknown). */
export function planHides(m: Membership | null, feature: string): boolean {
  if (!m) return false
  if (m.planCode === 'STARTER') return PLAN_FEATURES.find((f) => f.key === feature)?.starter === false
  if (!m.enforce) return false
  return !m.entitlements.some((e) => e.key === feature && e.enabled)
}

/** Ekip: Başlangıç has one manager, the owner, and cannot invite anyone. */
export function teamHidden(m: Membership | null): boolean {
  return m?.planCode === 'STARTER'
}

/** The pages (route names) each feature opens; a hidden feature hides them all, and opening one by its address goes to Genel bakış. */
export const PAGES_OF_FEATURE: Record<string, string[]> = {
  STUDENT_MANAGEMENT: ['panelStudents', 'panelStudentNew', 'panelStudent', 'panelCourseMembers'],
  ATTENDANCE: ['panelCourseAttendance', 'panelCourseAttendanceNew', 'panelCourseAttendanceSession'],
  DUES: ['panelDues', 'panelCourseDues', 'panelCourseDuesRecord'],
  EQUIPMENT: [
    'panelEquipment', 'panelEquipmentNew', 'panelEquipmentImport', 'panelEquipmentOverdue', 'panelEquipmentItem',
    'panelEquipmentIncrease', 'panelEquipmentAdjust', 'panelEquipmentGive', 'panelEquipmentReturn',
  ],
}

/**
 * The number a limit allows (MAX_COURSES, MAX_LOCATIONS), or null when there is none to show: Başlangıç uses the comparison
 * table (planFeatures), also before launch; other plans use the API number once the rules are enforced.
 */
export function planLimit(m: Membership | null, key: string): number | null {
  if (!m) return null
  if (m.planCode === 'STARTER' || m.state === 'NONE') {
    const v = PLAN_FEATURES.find((f) => f.key === key)?.starter
    if (v === 'onlyOwner') return 1
    return typeof v === 'object' && v !== null ? v.limit : null
  }
  if (!m.enforce) return null
  return m.entitlements.find((e) => e.key === key)?.limit ?? null
}

/** Is the page with this route name hidden for this membership? */
export function pageHidden(m: Membership | null, routeName: string): boolean {
  if (routeName === 'panelTeam') return teamHidden(m)
  return Object.entries(PAGES_OF_FEATURE).some(([feature, pages]) => pages.includes(routeName) && planHides(m, feature))
}

export const planAccess = {
  state,
  /** The open kurum is on Başlangıç. */
  starter: computed(() => state.membership?.planCode === 'STARTER'),
  hides: (feature: string) => planHides(state.membership, feature),
  pageHidden: (routeName: string) => pageHidden(state.membership, routeName),
  limit: (key: string) => planLimit(state.membership, key),
  /** After a plan change on Üyelik. */
  reload: () => load(state.providerId),
  /** Üyelik read a fresher answer for the open kurum: use it. */
  sync: (providerId: string, m: Membership) => {
    if (providerId !== state.providerId) return
    token++
    state.membership = m
  },
}
