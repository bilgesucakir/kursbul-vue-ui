/**
 * Who sees what in the Kurum section (docs/sides/provider.md section 5, API doc 15).
 * UX only: the API answers 403 for anything a role may not do. No role (an unknown or missing one) gets the least rights.
 */
import type { ProviderRole } from '@/api/types'

export type ProviderPage = 'info' | 'locations' | 'team' | 'membership' | 'settings'

type Role = ProviderRole | null | undefined

/** List, invite, change roles and remove managers (API: 403 OWNER_ONLY for staff). */
export function canManageTeam(role: Role): boolean {
  return role === 'OWNER'
}

/** Delete the kurum (API: 403 OWNER_ONLY for staff). */
export function canDeleteProvider(role: Role): boolean {
  return role === 'OWNER'
}

/** The monthly summary email goes to the owners, so only they may switch it (API: 403 OWNER_ONLY). */
export function canChangeSummaryEmail(role: Role): boolean {
  return role === 'OWNER'
}

/** Owners and staff both edit the kurum, its locations, service areas and pictures (API doc 15, since 2026-12-07). */
export function canEditProvider(role: Role): boolean {
  return role === 'OWNER' || role === 'STAFF'
}

/**
 * The Kurum pages shown in the side menu. Ayarlar is hidden from staff; Ekip stays (staff see a short note there,
 * because the member list is owner only in the API); Üyelik is readable by every manager.
 */
export function visibleProviderPages(role: Role): ProviderPage[] {
  const pages: ProviderPage[] = ['info', 'locations', 'team', 'membership']
  if (canDeleteProvider(role)) pages.push('settings')
  return pages
}

/**
 * Add, edit, publish, archive, duplicate and delete courses: owners and staff both (API doc 16 "Permissions",
 * docs/sides/provider.md section 5). Anyone else gets 403 FORBIDDEN, so the buttons are hidden for them.
 */
export function canManageCourses(role: Role): boolean {
  return role === 'OWNER' || role === 'STAFF'
}

/**
 * Add, edit, end enrolments, answer joins and set join codes: owners and staff both (API docs 30 and 31, `isProviderMember`).
 * Writes also need the plan feature STUDENT_MANAGEMENT (see `studentWritesAllowed`); the API answers 403 for either.
 */
export function canManageStudents(role: Role): boolean {
  return role === 'OWNER' || role === 'STAFF'
}

/** Take, correct and delete yoklama, and read and export it: owners and staff both (API doc 32, `isProviderMember`). Writes also need the plan feature ATTENDANCE. */
export function canManageAttendance(role: Role): boolean {
  return role === 'OWNER' || role === 'STAFF'
}
