# SEO: search engines and the worker

Goal: Google and Bing can find and show the public pages: home `/`, course search `/courses`, each course `/courses/<id>` and each kurum `/providers/<id>`. The app is a single-page app, so the server must put the page-specific tags in the HTML itself; that is the job of a small Cloudflare Worker (`worker/index.ts`).

## What is in place

| Part | Where | What |
|---|---|---|
| `robots.txt` | `public/robots.txt` | Public pages allowed; `/panel`, `/admin`, `/account`, `/messages`, `/my-courses`, `/applications`, `/notifications`, `/saved`, `/login`, `/register`, `/auth/`, `/courses/*/apply` and the other sign-in pages blocked. Points to the sitemap. |
| Default tags | `index.html` | Description, `og:*`, `twitter:*`, `theme-color`. There is **no default `og:image`** yet (see below). |
| Worker | `worker/index.ts`, pure logic in `worker/seo.ts` | `/sitemap.xml` and the tags of course and kurum pages. |
| Worker config | `wrangler.jsonc` | `main`, assets binding `ASSETS`, `run_worker_first: ["/sitemap.xml", "/courses/*", "/providers/*"]`. Every other file (all of `/assets/*`, `robots.txt`, `/.well-known/assetlinks.json`) is served by the asset layer without running the worker; `public/_headers` still applies to them. |

## How the worker routes

- `GET /sitemap.xml`: all published courses and all kurums from `GET /api/v1/courses/search` and `GET /api/v1/providers/search` (50 per page, at most 20 pages each, so 40 API calls per refresh), plus the fixed pages (`STATIC_SITEMAP_PATHS`: `/`, `/courses`, `/kurumlar-icin`, `/destek`, the legal texts). The API gives no update date, so there is no `<lastmod>`. If the API fails the sitemap still lists what was read (at least home and `/courses`).
- `GET /courses/<uuid>` and `GET /providers/<uuid>` (exact; `/courses/<id>/apply` and non-UUID paths are not touched): the worker fetches the public course or kurum, and rewrites the title, meta description, `og:*` and `twitter:*` tags, and adds the canonical link, `og:url`, `og:image` (first photo / logo, https only) and one JSON-LD block (`Course` with provider; `EducationalOrganization` with locality). No phone, email or street address goes into the page head. If the API says not found, is slow (3 s timeout) or errors, the plain `index.html` is served and the app shows its own page.
- Anything else the worker is reached for is passed to `env.ASSETS.fetch(request)` unchanged. Only GET and HEAD are handled.

## Caching (Cache API, per Cloudflare data centre)

| What | Time |
|---|---|
| Sitemap, built completely | 6 hours |
| Sitemap with a failed page | 15 minutes |
| Course / kurum found | 1 hour |
| Course / kurum not found (404) | 10 minutes (so random ids do not reach the API) |
| API error or timeout | not cached |

Rate limits (API): search 120 per minute per IP, public read 300 per minute per IP. A sitemap refresh is 40 sequential calls, once per 6 hours per data centre; a page costs one call per hour per data centre. Raise `SITEMAP_MAX_PAGES` (1000 courses and 1000 kurums now) only together with the Worker plan's subrequest limit (50 on the free plan, 1000 on paid) and the search limit; past that, split into a sitemap index.

## Owner steps (once, after the deploy)

1. Check `https://kursbul.app/robots.txt`, `https://kursbul.app/sitemap.xml` and view-source of a course page (title, `application/ld+json`).
2. Google Search Console: add a **Domain** property `kursbul.app`; verify with the DNS TXT record Google shows, added in Cloudflare (DNS > Records > TXT, name `@`). Then Sitemaps > submit `https://kursbul.app/sitemap.xml`.
3. Bing Webmaster Tools: sign in, "Import from Google Search Console" (or add the site and verify by DNS CNAME/TXT in Cloudflare), then submit the same sitemap.
4. Later: URL Inspection for one course page to see the rendered tags and the JSON-LD (Rich Results Test).

## Open

- Default share image: `og:image` needs a PNG/JPG (SVG is not supported by most consumers), 1200x630, in `public/`. Add it and the tag in `index.html`; until then course and kurum pages without a photo have no image and use the small Twitter card.
- Description meta is not updated client-side during in-app navigation (title already is, `usePageTitle`).
- **Fixed pages have their own head (2026-12-23):** Search Console (page indexing, 2026-12-18: 22 indexed, 53 not; 24 "duplicate without user-selected canonical", 27 "crawled, currently not indexed", one 404, one 401) showed the fixed pages sharing one title and description. The worker now gives `/`, `/courses` and the three legal pages their own title, description, canonical, `og:url` and JSON-LD (`STATIC_HEADS` in `worker/seo.ts`; the home page has a `WebSite` with a `SearchAction` to `/courses?q=`). After deploy: in Search Console, inspect `/` and `/courses` and request indexing; open the duplicate list for its example URLs to see which pages are left.
- **Site title (owner 2026-12-23):** the home page and pages without their own title read "Kursbul – Size en uygun kursu bulun" (`index.html` title, `og:title`, `twitter:title`; `t.siteTitle` in `usePageTitle`), brand first, then the words people search for. Other pages stay "<page> · Kursbul".
- Indexed text is Turkish only (`lang="tr"`).

## Tests

`worker/seo.test.ts` (Vitest): path matching (not `/apply`), escaping, JSON-LD, description trimming, meta and head building, sitemap XML. The Worker's fetch and cache code is thin and not unit tested; check it after deploy with the steps above.
