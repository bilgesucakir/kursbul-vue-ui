// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  STATIC_HEADS,
  STATIC_SITEMAP_PATHS,
  buildCourseHead,
  buildProviderHead,
  buildSitemapXml,
  escapeHtml,
  headAppendHtml,
  jsonLdString,
  matchRoute,
  metaReplacements,
  sitemapEntries,
  toSeoCourse,
  toSeoProvider,
  trimDescription,
} from './seo'

const ID = '123e4567-e89b-42d3-a456-426614174000'
const ID2 = '223e4567-e89b-42d3-a456-426614174001'

describe('listing pages', () => {
  it('gives the home and search pages one canonical url each', () => {
    expect(matchRoute('/')).toMatchObject({ kind: 'listing', canonical: 'https://kursbul.app/' })
    expect(matchRoute('/courses')).toMatchObject({ kind: 'listing', canonical: 'https://kursbul.app/courses' })
    expect(matchRoute('/courses/')).toMatchObject({ kind: 'listing', canonical: 'https://kursbul.app/courses' })
    expect(matchRoute('/login').kind).toBe('other')
  })

  it('gives every fixed page its own title and description, so none reads as a copy (Search Console 2026-12-23)', () => {
    const heads = Object.values(STATIC_HEADS)
    expect(new Set(heads.map((h) => h.title)).size).toBe(heads.length)
    expect(new Set(heads.map((h) => h.description)).size).toBe(heads.length)
    expect(STATIC_HEADS['/']!.title).toBe('Kursbul – Size en uygun kursu bulun')
    expect(STATIC_HEADS['/']!.jsonLd).toContain('SearchAction')
    expect(matchRoute('/yasal/cerez-politikasi')).toMatchObject({ kind: 'listing', canonical: 'https://kursbul.app/yasal/cerez-politikasi' })
    for (const p of STATIC_SITEMAP_PATHS) expect(matchRoute(p).kind, p).toBe('listing')
    for (const h of heads) expect(h.description.length).toBeLessThanOrEqual(160)
  })
})

describe('matchRoute', () => {
  it('matches the sitemap, course and kurum pages', () => {
    expect(matchRoute('/sitemap.xml')).toEqual({ kind: 'sitemap' })
    expect(matchRoute(`/courses/${ID}`)).toEqual({ kind: 'course', id: ID })
    expect(matchRoute(`/courses/${ID}/`)).toEqual({ kind: 'course', id: ID })
    expect(matchRoute(`/providers/${ID.toUpperCase()}`)).toEqual({ kind: 'provider', id: ID })
  })
  it('does not match apply, search, odd ids or other paths', () => {
    for (const p of [`/courses/${ID}/apply`, '/courses/search', '/courses/abc', `/providers/${ID}/x`, '/login', `/x/courses/${ID}`]) {
      expect(matchRoute(p)).toEqual({ kind: 'other' })
    }
  })
})

describe('escaping', () => {
  it('escapes html', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;')
  })
  it('keeps json-ld from closing the script block', () => {
    const s = jsonLdString({ a: '</script><script>alert(1)</script> & >' })
    expect(s).not.toContain('<')
    expect(s).not.toContain('>')
    expect(JSON.parse(s).a).toBe('</script><script>alert(1)</script> & >')
  })
})

describe('trimDescription', () => {
  it('collapses white space and leaves short text alone', () => {
    expect(trimDescription('  a \n\n b  ')).toBe('a b')
  })
  it('cuts long text at a word end with an ellipsis, within 155 characters', () => {
    const out = trimDescription('kelime '.repeat(60))
    expect(out.length).toBeLessThanOrEqual(155)
    expect(out.endsWith('…')).toBe(true)
    expect(out).not.toMatch(/\s…$/)
  })
})

const rawCourse = {
  id: ID,
  name: 'Yüzme <b>Kursu</b>',
  description: null,
  branch: { id: 1, name: 'Yüzme' },
  customBranchName: null,
  cityName: 'İstanbul',
  districtName: 'Kadıköy',
  provider: { id: ID2, name: 'Mavi Spor & Sanat', type: 'COMPANY' },
  free: false,
  priceAmount: 1500,
  currency: 'TRY',
  thumbnailUrl: 'http://insecure.example/x.jpg',
  photos: [{ id: 'p', width: 1, height: 1, urls: { small: 'https://img.example/s.jpg', medium: 'https://img.example/m.jpg', large: 'https://img.example/l.jpg' } }],
}

describe('course head', () => {
  it('reads the API answer', () => {
    const c = toSeoCourse(rawCourse)!
    expect(c.image).toBe('https://img.example/l.jpg')
    expect(c.branch).toBe('Yüzme')
    expect(c.providerId).toBe(ID2)
    expect(toSeoCourse({ id: 'nope', name: 'x' })).toBeNull()
    expect(toSeoCourse(null)).toBeNull()
  })
  it('builds title, fallback description, canonical and JSON-LD', () => {
    const h = buildCourseHead(toSeoCourse(rawCourse)!)
    expect(h.title).toBe('Yüzme <b>Kursu</b> · Mavi Spor & Sanat · Kursbul')
    expect(h.description).toBe("Yüzme kursu, Kadıköy, İstanbul, Mavi Spor & Sanat ile. Kursbul'da inceleyin ve başvurun.")
    expect(h.canonical).toBe(`https://kursbul.app/courses/${ID}`)
    const ld = JSON.parse(h.jsonLd)
    expect(ld['@type']).toBe('Course')
    expect(ld.provider).toEqual({ '@type': 'Organization', name: 'Mavi Spor & Sanat', url: `https://kursbul.app/providers/${ID2}` })
    expect(ld.offers.price).toBe(1500)
    expect(h.jsonLd).not.toContain('<')
  })
  it('uses the real description and ignores non-https thumbnails', () => {
    const c = toSeoCourse({ ...rawCourse, photos: [], description: 'Çocuklar için yüzme dersi.' })!
    expect(c.image).toBeNull()
    expect(buildCourseHead(c).description).toBe('Çocuklar için yüzme dersi.')
  })
  it('rewrites meta tags and escapes appended html', () => {
    const h = buildCourseHead(toSeoCourse(rawCourse)!)
    expect(metaReplacements(h)['meta[name="twitter:card"]']).toBe('summary_large_image')
    const html = headAppendHtml({ ...h, canonical: 'https://kursbul.app/x?a="1"&b=<2>' })
    expect(html).toContain('href="https://kursbul.app/x?a=&quot;1&quot;&amp;b=&lt;2&gt;"')
    expect(html).toContain('<script type="application/ld+json">')
    expect(html).toContain('og:image')
    const noImage = buildCourseHead(toSeoCourse({ ...rawCourse, photos: [] })!)
    expect(headAppendHtml(noImage)).not.toContain('og:image')
    expect(metaReplacements(noImage)['meta[name="twitter:card"]']).toBe('summary')
  })
})

describe('provider head', () => {
  const raw = {
    id: ID2,
    name: 'Mavi Spor',
    description: null,
    website: 'https://mavispor.example',
    logo: { id: 'l', width: 1, height: 1, urls: { small: 'https://img.example/ls.png', medium: 'https://img.example/lm.png', large: 'https://img.example/ll.png' } },
    venues: [
      { primary: false, place: { cityName: 'Ankara', districtName: 'Çankaya' } },
      { primary: true, place: { cityName: 'İstanbul', districtName: 'Kadıköy' } },
    ],
    serviceAreas: [],
  }
  it('builds title, description and LocalBusiness-style JSON-LD without contact data', () => {
    const p = toSeoProvider(raw)!
    expect(p.districtName).toBe('Kadıköy')
    const h = buildProviderHead(p)
    expect(h.title).toBe('Mavi Spor · Kursbul')
    expect(h.description).toContain('Kadıköy, İstanbul')
    const ld = JSON.parse(h.jsonLd)
    expect(ld['@type']).toBe('EducationalOrganization')
    expect(ld.address).toEqual({ '@type': 'PostalAddress', addressCountry: 'TR', addressLocality: 'Kadıköy', addressRegion: 'İstanbul' })
    expect(ld.url).toBe(`https://kursbul.app/providers/${ID2}`)
    expect(ld.image).toBe('https://img.example/ll.png')
    expect(h.jsonLd).not.toMatch(/phone|email/i)
  })
  it('falls back to service areas and rejects bad data', () => {
    expect(toSeoProvider({ ...raw, venues: [], serviceAreas: [{ cityName: 'İzmir', districtName: null }] })!.cityName).toBe('İzmir')
    expect(toSeoProvider({ id: ID2 })).toBeNull()
  })
})

describe('sitemap', () => {
  it('lists home, search, courses and kurums once each, skipping bad ids', () => {
    const e = sitemapEntries([ID, ID, 'bad'], [ID2])
    expect(e.map((x) => x.path)).toEqual([...STATIC_SITEMAP_PATHS, `/courses/${ID}`, `/providers/${ID2}`])
  })
  it('builds valid xml with escaped text and optional lastmod', () => {
    const xml = buildSitemapXml([{ path: '/' }, { path: '/a&b', lastmod: '2026-12-01' }, { path: '/c', lastmod: 'junk' }])
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
    expect(xml).toContain('<loc>https://kursbul.app/</loc>')
    expect(xml).toContain('<loc>https://kursbul.app/a&amp;b</loc><lastmod>2026-12-01</lastmod>')
    expect(xml).not.toContain('junk')
  })
})
