import type { Membership } from '@/api/types'

export interface ManagerLimit {
  /** Whether the plan limit is checked at all (membership enforcement is off until launch, doc 27). */
  enforced: boolean
  limit: number | null
  used: number
  /** True when one more invitation would be refused (PLAN_LIMIT_REACHED). */
  full: boolean
}

/** The plan's manager limit from `GET .../membership` (MAX_MANAGERS counts members plus open invitations). */
export function managerLimit(m: Pick<Membership, 'enforce' | 'entitlements'> | null): ManagerLimit {
  const e = m?.entitlements?.find((x) => x.key === 'MAX_MANAGERS')
  const limit = e?.limit ?? null
  const used = e?.used ?? 0
  const enforced = !!m?.enforce
  return { enforced, limit, used, full: enforced && limit !== null && used >= limit }
}

/** True for the one and only OWNER: their role cannot be changed (API: 409 LAST_OWNER), so the page offers no button. */
export function isOnlyOwner(members: readonly { accountId: string; role: string }[], accountId: string): boolean {
  const owners = members.filter((m) => m.role === 'OWNER')
  return owners.length === 1 && owners[0]!.accountId === accountId
}
