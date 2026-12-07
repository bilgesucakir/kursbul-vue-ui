/** The ten legal texts: file, address, language, and which version number (from the API) belongs to each. */
import type { LegalVersions } from '@/api/types'
import { safeUrl } from '@/legal/legalLinks'

export type LegalLang = 'tr' | 'en'

export interface LegalDoc {
  /** File name in src/legal/texts/<lang>/ (also the target other texts use in their links). */
  file: string
  lang: LegalLang
  path: string
  /** Which entry of GET /legal/versions this text is. */
  versionKey: keyof LegalVersions
  /** The same text in the other language. */
  otherFile: string
}

const PAIRS: { versionKey: keyof LegalVersions; tr: [string, string]; en: [string, string] }[] = [
  { versionKey: 'terms', tr: ['kullanim-kosullari.md', '/yasal/kullanim-kosullari'], en: ['terms-of-use.md', '/en/legal/terms-of-use'] },
  { versionKey: 'privacy', tr: ['kvkk-aydinlatma-metni.md', '/yasal/aydinlatma-metni'], en: ['privacy-notice.md', '/en/legal/privacy-notice'] },
  { versionKey: 'healthConsent', tr: ['acik-riza-saglik-verisi.md', '/yasal/acik-riza'], en: ['health-data-consent.md', '/en/legal/health-data-consent'] },
  { versionKey: 'guardian', tr: ['veli-beyani.md', '/yasal/veli-beyani'], en: ['guardian-declaration.md', '/en/legal/guardian-declaration'] },
  { versionKey: 'cookies', tr: ['cerez-politikasi.md', '/yasal/cerez-politikasi'], en: ['cookie-policy.md', '/en/legal/cookie-policy'] },
]

export const legalDocs: LegalDoc[] = PAIRS.flatMap((p) => [
  { file: p.tr[0], lang: 'tr' as const, path: p.tr[1], versionKey: p.versionKey, otherFile: p.en[0] },
  { file: p.en[0], lang: 'en' as const, path: p.en[1], versionKey: p.versionKey, otherFile: p.tr[0] },
])

export function docByFile(file: string): LegalDoc | undefined {
  return legalDocs.find((d) => d.file === file)
}

export type ResolvedLink =
  | { kind: 'internal'; path: string }
  | { kind: 'external'; href: string }
  | { kind: 'plain' }

/** Where a Markdown link goes. Only the ten files and https addresses become links; everything else is shown as text. */
export function resolveLink(target: string): ResolvedLink {
  const doc = docByFile(target)
  if (doc) return { kind: 'internal', path: doc.path }
  const href = safeUrl(target)
  if (href) return { kind: 'external', href }
  return { kind: 'plain' }
}
