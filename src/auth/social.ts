/** Shared handling of Google / Apple sign-in results. */
import type { Router } from 'vue-router'
import type { SocialSignInResponse } from '@/api/types'
import { safeReturnPath } from './returnPath'
import { session } from './session'
import { setPendingSignup } from './pendingSignup'

export async function handleSocialResult(r: SocialSignInResponse, router: Router): Promise<void> {
  if (r.result === 'SESSION') {
    session.start(r)
    const back = safeReturnPath(router.currentRoute.value.query.redirect)
    await router.replace(r.emailVerified ? (back ?? (await session.homePath())) : '/verify-email')
    return
  }
  setPendingSignup(r)
  await router.replace('/social-signup')
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Random nonce (hex) that we keep; Apple gets only its SHA-256. */
export function randomNonce(): string {
  return toHex(crypto.getRandomValues(new Uint8Array(32)))
}

/** Lowercase hex SHA-256: what the API compares with the `nonce` claim. */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return toHex(new Uint8Array(digest))
}
