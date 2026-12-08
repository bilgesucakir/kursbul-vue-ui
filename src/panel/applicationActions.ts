/**
 * The forms of the actions on one application (docs/tabs/panel-applications.md section 2, API doc 19): the tryout invitation
 * (date and time on the Turkish clock, place, note), the decision to decline (reason and note) and the removal from the course.
 * Pure functions: `now` is a parameter. The API checks everything again.
 */
import type { RejectionReason, RejectRequest, RemoveRequest, TryoutInvitationRequest } from '@/api/types'
import { t } from '@/i18n'
import { toHeldAt, turkishToMs } from '@/panel/attendanceTime'

/** The reasons of doc 19 in the order a kurum thinks of them; OTHER last. */
export const REJECTION_REASONS: RejectionReason[] = ['DID_NOT_ATTEND_TRYOUT', 'AGE_NOT_SUITABLE', 'TRYOUT_RESULT', 'COURSE_FULL', 'OTHER']
export const ACTION_LIMITS = { note: 500, place: 200, tryoutNotes: 500 } as const

export interface TryoutForm {
  /** "yyyy-MM-dd", the Turkish day */
  date: string
  /** "HH:mm", the Turkish clock */
  time: string
  place: string
  notes: string
}
export type TryoutErrors = Partial<Record<keyof TryoutForm, string>>

export const emptyTryoutForm = (): TryoutForm => ({ date: '', time: '', place: '', notes: '' })

/** An empty object means the invitation can be sent. The time must be in the future on the Turkish clock. */
export function validateTryout(form: TryoutForm, now: Date = new Date()): TryoutErrors {
  const e: TryoutErrors = {}
  if (!form.date) e.date = t.panelApps.tryoutErrors.date
  if (!form.time) e.time = t.panelApps.tryoutErrors.time
  if (form.date && form.time) {
    const ms = turkishToMs(form.date, form.time)
    if (ms === null) e.date = t.panelApps.tryoutErrors.date
    else if (ms <= now.getTime()) e.date = t.panelApps.tryoutErrors.past
  }
  if (!form.place.trim()) e.place = t.panelApps.tryoutErrors.place
  else if (form.place.trim().length > ACTION_LIMITS.place) e.place = t.validation.maxLength(ACTION_LIMITS.place)
  if (form.notes.length > ACTION_LIMITS.tryoutNotes) e.notes = t.validation.maxLength(ACTION_LIMITS.tryoutNotes)
  return e
}

/** The invitation body: the Turkish date and time become a UTC instant (Turkey has no daylight saving). The note is left out when empty. */
export function toTryoutRequest(form: TryoutForm, version: number): TryoutInvitationRequest {
  const body: TryoutInvitationRequest = { version, tryoutAt: toHeldAt(form.date, form.time) ?? '', tryoutPlace: form.place.trim() }
  if (form.notes.trim()) body.tryoutNotes = form.notes.trim()
  return body
}

export interface DecisionForm {
  reason: RejectionReason | ''
  note: string
}

export const emptyDecisionForm = (): DecisionForm => ({ reason: '', note: '' })

export const checkNote = (note: string): string | null => (note.length > ACTION_LIMITS.note ? t.validation.maxLength(ACTION_LIMITS.note) : null)

/** Reason and note are both optional; nothing is sent for an empty one. */
export function toRejectRequest(form: DecisionForm, version: number): RejectRequest {
  const body: RejectRequest = { version }
  if (form.reason) body.reason = form.reason
  if (form.note.trim()) body.note = form.note.trim()
  return body
}

export function toRemoveRequest(note: string, version: number): RemoveRequest {
  const body: RemoveRequest = { version }
  if (note.trim()) body.note = note.trim()
  return body
}
