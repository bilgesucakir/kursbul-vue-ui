/**
 * How a kurum's social media address is shown: the platform's logo and the account name
 * ("@bilgesucakirr"), not the whole address. Only http(s) addresses become links (externalUrl).
 */
import { externalUrl } from './safeLink'

export interface SocialLinkView {
  key: string
  href: string
  /** "@bilgesucakirr", "kadikoyvoleybol", or the short address when no account name can be read */
  handle: string
}

const AT_PLATFORMS = new Set(['instagram', 'x', 'tiktok'])

/** The account name from a profile address, or a short "host/path" when the address has another shape. */
export function socialHandle(key: string, href: string): string {
  let u: URL
  try {
    u = new URL(href)
  } catch {
    return href
  }
  const parts = u.pathname.split('/').filter(Boolean)
  const host = u.hostname.replace(/^www\./, '')
  const short = (host + (parts.length ? '/' + parts.join('/') : '')).slice(0, 60)
  if (parts.length === 0) return short
  const first = decodeURIComponent(parts[0]!)
  if (AT_PLATFORMS.has(key) && parts.length === 1) return first.startsWith('@') ? first : `@${first}`
  if (key === 'youtube' && first.startsWith('@')) return first
  if (key === 'linkedin' && (first === 'in' || first === 'company') && parts[1]) return decodeURIComponent(parts[1])
  if (key === 'facebook' && parts.length === 1) return first
  return short
}

/** The links to show, in the order the form lists the platforms; addresses that are not http(s) are left out. */
export function socialLinks(links: Record<string, string> | null | undefined, order: readonly string[]): SocialLinkView[] {
  const all = links ?? {}
  const keys = [...order.filter((k) => k in all), ...Object.keys(all).filter((k) => !order.includes(k))]
  return keys.flatMap((key) => {
    const href = externalUrl(all[key])
    return href ? [{ key, href, handle: socialHandle(key, href) }] : []
  })
}
