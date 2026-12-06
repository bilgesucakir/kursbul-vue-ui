/**
 * What the account pages share. The shell (AccountShellView) loads the account once and provides it,
 * plus one place for the message at the top of the page. Children only inject.
 */
import { inject } from 'vue'
import type { InjectionKey, Ref } from 'vue'
import type { Account } from '@/api/types'

export interface PageNotice {
  kind: 'success' | 'error' | 'info'
  text: string
}

export interface AccountContext {
  account: Ref<Account | null>
  /** Replaces the account (for example with the answer of PUT /profile). */
  setAccount(account: Account): void
  /** Reads the account again. */
  reload(): Promise<void>
  /** Shows a message at the top of the page; null clears it. */
  notify(notice: PageNotice | null): void
}

export const accountContextKey: InjectionKey<AccountContext> = Symbol('accountContext')

export function useAccountContext(): AccountContext {
  const ctx = inject(accountContextKey)
  if (!ctx) throw new Error('Account pages must be inside AccountShellView')
  return ctx
}
