/**
 * Pure parts of the SEO worker (no Cloudflare types, no network): path matching, picking the few fields we need from the
 * public API answers, building the title / description / JSON-LD, escaping, and the sitemap XML. Tested in seo.test.ts.
 * See docs/seo.md.
 */

export const SITE_ORIGIN = 'https://kursbul.app'
export const SITE_NAME = 'Kursbul'

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
const COURSE_PATH = new RegExp(`^/courses/(${UUID})/?$`, 'i')
const PROVIDER_PATH = new RegExp(`^/providers/(${UUID})/?$`, 'i')
const UUID_ONLY = new RegExp(`^${UUID}$`, 'i')

export type Route =
  | { kind: 'sitemap' }
  | { kind: 'course'; id: string }
  | { kind: 'provider'; id: string }
  /**
   * The home page, the search page and the legal pages: their own title, description and canonical url, so Google does not
   * read them as copies of one another (Search Console 2026-12-23: "duplicate without user-selected canonical"), and
   * /courses?q=… and /courses?page=2 count as one page.
   */
  | { kind: 'listing'; canonical: string; head: SeoHead }
  | { kind: 'other' }

/** Which of our paths the worker handles. `/courses/<id>/apply`, `/courses/search`, bad ids and everything else are "other". */
export function matchRoute(pathname: string): Route {
  if (pathname === '/sitemap.xml') return { kind: 'sitemap' }
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  const fixed = STATIC_HEADS[path]
  if (fixed) return { kind: 'listing', canonical: fixed.canonical, head: fixed }
  const course = COURSE_PATH.exec(pathname)
  if (course) return { kind: 'course', id: course[1]!.toLowerCase() }
  const provider = PROVIDER_PATH.exec(pathname)
  if (provider) return { kind: 'provider', id: provider[1]!.toLowerCase() }
  return { kind: 'other' }
}

// ---------- escaping ----------

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

export function escapeXml(s: string): string {
  return escapeHtml(s)
}

/** JSON for a `<script type="application/ld+json">` block: "<" (so no "</script>"), ">" , "&" and the two odd line separators become \u escapes. */
export function jsonLdString(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

// ---------- reading the API answers ----------

export interface SeoCourse {
  id: string
  name: string
  description: string | null
  branch: string | null
  cityName: string | null
  districtName: string | null
  providerId: string | null
  providerName: string | null
  image: string | null
  free: boolean
  price: number | null
  currency: string | null
}

export interface SeoProvider {
  id: string
  name: string
  description: string | null
  cityName: string | null
  districtName: string | null
  image: string | null
  website: string | null
}

type Obj = Record<string, unknown>

function obj(v: unknown): Obj | null {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null
}
function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : null
}
function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}
/** Only absolute https addresses go into og:image and JSON-LD. */
export function httpsUrl(v: unknown): string | null {
  const s = str(v)
  if (!s) return null
  try {
    const u = new URL(s)
    return u.protocol === 'https:' ? u.toString() : null
  } catch {
    return null
  }
}
function firstImage(v: unknown): string | null {
  if (!Array.isArray(v)) return null
  const urls = obj(obj(v[0])?.urls)
  return urls ? (httpsUrl(urls.large) ?? httpsUrl(urls.medium) ?? httpsUrl(urls.small)) : null
}

/** From a `PublicCourseResponse`. Null when it does not look like a course. */
export function toSeoCourse(raw: unknown): SeoCourse | null {
  const o = obj(raw)
  const id = str(o?.id)
  const name = str(o?.name)
  if (!o || !id || !name || !UUID_ONLY.test(id)) return null
  const provider = obj(o.provider)
  return {
    id: id.toLowerCase(),
    name,
    description: str(o.description),
    branch: str(obj(o.branch)?.name) ?? str(o.customBranchName),
    cityName: str(o.cityName),
    districtName: str(o.districtName),
    providerId: str(provider?.id),
    providerName: str(provider?.name),
    image: firstImage(o.photos) ?? httpsUrl(o.thumbnailUrl),
    free: o.free === true,
    price: num(o.priceAmount),
    currency: str(o.currency),
  }
}

/** From a `PublicProviderResponse`. Null when it does not look like a provider. */
export function toSeoProvider(raw: unknown): SeoProvider | null {
  const o = obj(raw)
  const id = str(o?.id)
  const name = str(o?.name)
  if (!o || !id || !name || !UUID_ONLY.test(id)) return null
  const venues = Array.isArray(o.venues) ? o.venues.map(obj) : []
  const venue = venues.find((v) => v?.primary === true) ?? venues[0]
  const areas = Array.isArray(o.serviceAreas) ? o.serviceAreas.map(obj) : []
  const place = obj(venue?.place) ?? areas[0] ?? null
  const logo = obj(o.logo)
  return {
    id: id.toLowerCase(),
    name,
    description: str(o.description),
    cityName: str(place?.cityName),
    districtName: str(place?.districtName),
    image: logo ? firstImage([logo]) : null,
    website: httpsUrl(o.website),
  }
}

// ---------- the head of a page ----------

/** The fixed pages: home, search and the legal texts, each with its own words (brand first on the home page). */
export const STATIC_HEADS: Record<string, SeoHead> = {
  '/': staticHead('/', `${SITE_NAME} – Size en uygun kursu bulun`,
    'Yakınınızdaki spor, sanat, müzik, hobi ve eğitim kurslarını bulun, karşılaştırın ve başvurun. Kulüpler, kurs merkezleri, belediyeler ve eğitmenler tek yerde.',
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: `${SITE_ORIGIN}/`,
      inLanguage: 'tr',
      potentialAction: { '@type': 'SearchAction', target: `${SITE_ORIGIN}/courses?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
    }),
  '/courses': staticHead('/courses', `Kurs ara: spor, sanat, müzik ve hobi kursları · ${SITE_NAME}`,
    'Kursları ilçe, branş, yaş, gün ve ücrete göre arayın; haritada görün, kurum ve kurs sayfalarını inceleyip başvurun.',
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Kurs ara', url: `${SITE_ORIGIN}/courses`, inLanguage: 'tr' }),
  '/kurumlar-icin': staticHead('/kurumlar-icin', `Kurumlar için: kurs, öğrenci, yoklama ve aidat takibi · ${SITE_NAME}`,
    'Kurslarınızı yayınlayın, başvuruları alın, öğrencilerinizi, yoklamayı ve aidatları takip edin.'),
  '/destek': staticHead('/destek', `Destek · ${SITE_NAME}`, 'Kursbul hakkında sık sorulan sorular ve destek adresi.'),
  '/yasal/kullanim-kosullari': staticHead('/yasal/kullanim-kosullari', `Kullanım koşulları · ${SITE_NAME}`, 'Kursbul kullanım koşulları.'),
  '/yasal/aydinlatma-metni': staticHead('/yasal/aydinlatma-metni', `Aydınlatma metni · ${SITE_NAME}`, 'Kursbul kişisel verilerin işlenmesine ilişkin aydınlatma metni.'),
  '/yasal/cerez-politikasi': staticHead('/yasal/cerez-politikasi', `Çerez politikası · ${SITE_NAME}`, 'Kursbul çerez politikası.'),
}

function staticHead(path: string, title: string, description: string, ld?: Obj): SeoHead {
  const canonical = `${SITE_ORIGIN}${path}`
  return {
    title,
    description,
    canonical,
    image: null,
    jsonLd: jsonLdString(ld ?? { '@context': 'https://schema.org', '@type': 'WebPage', name: title, url: canonical, inLanguage: 'tr' }),
  }
}

export interface SeoHead {
  title: string
  description: string
  canonical: string
  image: string | null
  jsonLd: string
}

const DESCRIPTION_MAX = 155

/** Collapses white space and cuts at a word end to at most `max` characters, adding "…" when something was cut. */
export function trimDescription(text: string, max = DESCRIPTION_MAX): string {
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s.,;:!-]+$/, '')}…`
}

function place(district: string | null, city: string | null): string | null {
  return [district, city].filter(Boolean).join(', ') || null
}

export function courseUrl(id: string): string {
  return `${SITE_ORIGIN}/courses/${id}`
}
export function providerUrl(id: string): string {
  return `${SITE_ORIGIN}/providers/${id}`
}

export function buildCourseHead(c: SeoCourse): SeoHead {
  const title = [c.name, c.providerName, SITE_NAME].filter(Boolean).join(' · ')
  const where = place(c.districtName, c.cityName)
  const description = trimDescription(
    c.description ??
      [
        c.branch ? `${c.branch} kursu` : `${c.name} kursu`,
        where ? `${where}` : null,
        c.providerName ? `${c.providerName} ile` : null,
      ]
        .filter(Boolean)
        .join(', ') + `. Kursbul'da inceleyin ve başvurun.`,
  )
  const canonical = courseUrl(c.id)
  const ld: Obj = { '@context': 'https://schema.org', '@type': 'Course', name: c.name, description, url: canonical }
  if (c.providerName) {
    const provider: Obj = { '@type': 'Organization', name: c.providerName }
    if (c.providerId) provider.url = providerUrl(c.providerId)
    ld.provider = provider
  }
  if (c.image) ld.image = c.image
  if (!c.free && c.price !== null && c.currency) {
    ld.offers = { '@type': 'Offer', price: c.price, priceCurrency: c.currency, url: canonical }
  }
  return { title, description, canonical, image: c.image, jsonLd: jsonLdString(ld) }
}

export function buildProviderHead(p: SeoProvider): SeoHead {
  const title = `${p.name} · ${SITE_NAME}`
  const where = place(p.districtName, p.cityName)
  const description = trimDescription(
    p.description ?? `${p.name}${where ? `, ${where}` : ''}. Kursbul'da kurumun kurslarını inceleyin ve başvurun.`,
  )
  const canonical = providerUrl(p.id)
  const ld: Obj = { '@context': 'https://schema.org', '@type': 'EducationalOrganization', name: p.name, description, url: canonical }
  if (p.districtName || p.cityName) {
    const address: Obj = { '@type': 'PostalAddress', addressCountry: 'TR' }
    if (p.districtName) address.addressLocality = p.districtName
    if (p.cityName) address.addressRegion = p.cityName
    ld.address = address
  }
  if (p.image) ld.image = p.image
  if (p.website) ld.sameAs = [p.website]
  return { title, description, canonical, image: p.image, jsonLd: jsonLdString(ld) }
}

/** index.html tags that exist already: selector -> new content attribute. */
export function metaReplacements(h: SeoHead): Record<string, string> {
  return {
    'meta[name="description"]': h.description,
    'meta[property="og:title"]': h.title,
    'meta[property="og:description"]': h.description,
    'meta[name="twitter:title"]': h.title,
    'meta[name="twitter:description"]': h.description,
    'meta[name="twitter:card"]': h.image ? 'summary_large_image' : 'summary',
  }
}

/** Tags that index.html does not have: canonical, og:url, images and the JSON-LD block, as HTML for the end of <head>. */
export function headAppendHtml(h: SeoHead): string {
  const parts = [
    `<link rel="canonical" href="${escapeHtml(h.canonical)}">`,
    `<meta property="og:url" content="${escapeHtml(h.canonical)}">`,
  ]
  if (h.image) {
    parts.push(`<meta property="og:image" content="${escapeHtml(h.image)}">`, `<meta name="twitter:image" content="${escapeHtml(h.image)}">`)
  }
  parts.push(`<script type="application/ld+json">${h.jsonLd}</script>`)
  return parts.join('')
}

// ---------- sitemap ----------

export interface SitemapEntry {
  path: string
  lastmod?: string | null
}

// The legal texts are public pages too (owner added the site to Google Search Console, 2026-12-20)
export const STATIC_SITEMAP_PATHS = ['/', '/courses', '/kurumlar-icin', '/destek', '/yasal/kullanim-kosullari', '/yasal/aydinlatma-metni', '/yasal/cerez-politikasi']

export function sitemapEntries(courseIds: Iterable<string>, providerIds: Iterable<string>): SitemapEntry[] {
  const out: SitemapEntry[] = STATIC_SITEMAP_PATHS.map((path) => ({ path }))
  const seen = new Set<string>()
  for (const id of courseIds) {
    const key = `/courses/${id.toLowerCase()}`
    if (UUID_ONLY.test(id) && !seen.has(key)) (seen.add(key), out.push({ path: key }))
  }
  for (const id of providerIds) {
    const key = `/providers/${id.toLowerCase()}`
    if (UUID_ONLY.test(id) && !seen.has(key)) (seen.add(key), out.push({ path: key }))
  }
  return out
}

/** The sitemap protocol allows 50 000 urls per file. */
export const SITEMAP_MAX_URLS = 50000

export function buildSitemapXml(entries: SitemapEntry[]): string {
  const rows = entries.slice(0, SITEMAP_MAX_URLS).map((e) => {
    const loc = `<loc>${escapeXml(SITE_ORIGIN + e.path)}</loc>`
    const lastmod = e.lastmod && /^\d{4}-\d{2}-\d{2}/.test(e.lastmod) ? `<lastmod>${escapeXml(e.lastmod)}</lastmod>` : ''
    return `<url>${loc}${lastmod}</url>`
  })
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</urlset>\n`
}
