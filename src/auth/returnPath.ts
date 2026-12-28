/**
 * Where to go after signing in: the page the person came from, kept in the address as `?redirect=/courses/123`.
 * Only a path inside this site is accepted (never another address, never the sign-in pages themselves), so the sign-in page
 * can not be used to send people elsewhere. No token or personal data ever goes into it.
 */
const AUTH_PATHS = ['/login', '/register', '/forgot-password', '/social-signup', '/verify-email', '/legal-update']

export function safeReturnPath(raw: unknown): string | null {
  const v = Array.isArray(raw) ? raw[0] : raw
  if (typeof v !== 'string' || v.length === 0 || v.length > 500) return null
  // eslint-disable-next-line no-control-regex
  if (!v.startsWith('/') || v.startsWith('//') || v.includes('\\') || /[\u0000-\u001f\u007f]/.test(v)) return null
  const path = v.split(/[?#]/)[0] ?? ''
  if (AUTH_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) return null
  return v
}

/** The sign-in address that brings the person back to `path` afterwards (an unsafe path is left out). */
export function loginLocation(path: string): { path: string; query?: { redirect: string } } {
  const back = safeReturnPath(path)
  return back ? { path: '/login', query: { redirect: back } } : { path: '/login' }
}
