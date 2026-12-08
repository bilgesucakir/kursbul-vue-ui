/** A web address the kurum wrote (website, social media): only http and https become links, never javascript: or anything else. */
export function externalUrl(value: string | null | undefined): string | null {
  if (!value) return null
  try {
    const u = new URL(value.trim())
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  } catch {
    return null
  }
}
