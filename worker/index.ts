/**
 * Cloudflare Worker in front of the static app (see docs/seo.md). It runs first only for:
 *   /sitemap.xml            built from the public API, cached
 *   /courses/<uuid>         index.html with title, description, canonical, Open Graph and JSON-LD of that course
 *   /providers/<uuid>       the same for a kurum page
 * (`run_worker_first` in wrangler.jsonc lists these paths; every other file is served by the asset layer directly.)
 * Whatever goes wrong, the visitor gets the normal index.html and the app shows its own page or not-found.
 */
import {
  buildCourseHead,
  buildProviderHead,
  buildSitemapXml,
  escapeHtml,
  headAppendHtml,
  matchRoute,
  metaReplacements,
  sitemapEntries,
  SITE_ORIGIN,
  toSeoCourse,
  toSeoProvider,
  type SeoHead,
} from './seo'

interface Env {
  ASSETS: Fetcher
}

const API = 'https://api.kursbul.app'
const API_TIMEOUT_MS = 3000

/** Cache times in seconds. Found: 1 h. Not found: 10 min (so random ids cannot hammer the API). Errors: never cached. */
const TTL_PAGE = 3600
const TTL_NOT_FOUND = 600
const TTL_SITEMAP = 6 * 3600
/** A sitemap built with failed pages (or only home + courses) is kept only briefly. */
const TTL_SITEMAP_PARTIAL = 15 * 60

/**
 * At most this many pages of 50 per list (courses, kurums): 2 x 20 = 40 API calls per refresh. That stays under the API's
 * 120 / minute / IP limit for search, and under the 50 subrequests a free-plan Worker may make per request.
 */
const SITEMAP_PAGE_SIZE = 50
const SITEMAP_MAX_PAGES = 20

type Cached<T> = { ok: true; data: T } | { ok: false }

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (request.method !== 'GET' && request.method !== 'HEAD') return env.ASSETS.fetch(request)
    try {
      const route = matchRoute(new URL(request.url).pathname)
      if (route.kind === 'sitemap') return await sitemap(ctx)
      if (route.kind === 'listing') {
        const shell = await env.ASSETS.fetch(request)
        return shell.ok && (shell.headers.get('content-type') ?? '').includes('text/html') ? withCanonical(shell, route.canonical) : shell
      }
      if (route.kind === 'course' || route.kind === 'provider') {
        const head = await pageHead(route.kind, route.id, ctx)
        const shell = await env.ASSETS.fetch(request)
        return head && shell.ok && (shell.headers.get('content-type') ?? '').includes('text/html') ? rewrite(shell, head) : shell
      }
    } catch {
      // fall through to the plain app
    }
    return env.ASSETS.fetch(request)
  },
}

function withCanonical(shell: Response, url: string): Response {
  return new HTMLRewriter()
    .on('head', { element: (el) => void el.append(`<link rel="canonical" href="${escapeHtml(url)}">`, { html: true }) })
    .transform(shell)
}

function rewrite(shell: Response, head: SeoHead): Response {
  const rewriter = new HTMLRewriter().on('title', { element: (el) => void el.setInnerContent(head.title) })
  for (const [selector, content] of Object.entries(metaReplacements(head))) {
    rewriter.on(selector, { element: (el) => void el.setAttribute('content', content) })
  }
  rewriter.on('head', { element: (el) => void el.append(headAppendHtml(head), { html: true }) })
  return rewriter.transform(shell)
}

// ---------- course and kurum pages ----------

async function pageHead(kind: 'course' | 'provider', id: string, ctx: ExecutionContext): Promise<SeoHead | null> {
  if (kind === 'course') {
    const c = await loadCached('course', id, ctx, `/api/v1/courses/${id}/public`, toSeoCourse)
    return c ? buildCourseHead(c) : null
  }
  const p = await loadCached('provider', id, ctx, `/api/v1/providers/${id}/public`, toSeoProvider)
  return p ? buildProviderHead(p) : null
}

async function loadCached<T>(kind: string, id: string, ctx: ExecutionContext, apiPath: string, parse: (raw: unknown) => T | null): Promise<T | null> {
  const cache = caches.default
  const key = new Request(`${SITE_ORIGIN}/__seo/${kind}/${id}`)
  const hit = await cache.match(key)
  if (hit) {
    const cached = (await hit.json()) as Cached<T>
    return cached.ok ? cached.data : null
  }
  let res: Response
  try {
    res = await fetch(API + apiPath, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(API_TIMEOUT_MS) })
  } catch {
    return null
  }
  if (res.status === 404) {
    ctx.waitUntil(cache.put(key, jsonResponse({ ok: false }, TTL_NOT_FOUND)))
    return null
  }
  if (!res.ok) return null
  const data = parse(await res.json().catch(() => null))
  if (!data) return null
  ctx.waitUntil(cache.put(key, jsonResponse({ ok: true, data }, TTL_PAGE)))
  return data
}

function jsonResponse(body: unknown, maxAge: number): Response {
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${maxAge}` } })
}

// ---------- sitemap ----------

let building: Promise<{ xml: string; maxAge: number }> | null = null

async function sitemap(ctx: ExecutionContext): Promise<Response> {
  const cache = caches.default
  const key = new Request(`${SITE_ORIGIN}/__seo/sitemap.xml`)
  const hit = await cache.match(key)
  if (hit) return hit
  // One build at a time per isolate, so a burst of requests does not repeat the 40 API calls.
  building ??= buildSitemap().finally(() => void (building = null))
  const built = await building
  const res = xmlResponse(built.xml, built.maxAge)
  ctx.waitUntil(cache.put(key, res.clone()))
  return res
}

async function buildSitemap(): Promise<{ xml: string; maxAge: number }> {
  const courses = await collectIds('/api/v1/courses/search', (item) => item.id)
  const providers = await collectIds('/api/v1/providers/search', (item) => item.id)
  const complete = courses.complete && providers.complete
  const xml = buildSitemapXml(sitemapEntries(courses.ids, providers.ids))
  return { xml, maxAge: complete ? TTL_SITEMAP : TTL_SITEMAP_PARTIAL }
}

function xmlResponse(xml: string, maxAge: number): Response {
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': `public, max-age=${maxAge}` } })
}

/** Walks the pages of a search endpoint one after the other. `complete` is false when a page failed or the cap was reached. */
async function collectIds(path: string, pick: (item: { id?: unknown }) => unknown): Promise<{ ids: string[]; complete: boolean }> {
  const ids: string[] = []
  for (let page = 0; page < SITEMAP_MAX_PAGES; page++) {
    let body: { items?: { id?: unknown }[]; totalPages?: unknown } | null = null
    try {
      const res = await fetch(`${API}${path}?page=${page}&size=${SITEMAP_PAGE_SIZE}`, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(API_TIMEOUT_MS * 2),
      })
      if (res.ok) body = await res.json()
    } catch {
      body = null
    }
    if (!body || !Array.isArray(body.items)) return { ids, complete: false }
    for (const item of body.items) {
      const id = pick(item)
      if (typeof id === 'string') ids.push(id)
    }
    if (typeof body.totalPages !== 'number' || page + 1 >= body.totalPages) return { ids, complete: true }
  }
  return { ids, complete: false }
}
