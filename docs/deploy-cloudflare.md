# Deploying the web client to Cloudflare Workers (kursbul.app)

The built app (`dist/`) is served as **static assets** by a Cloudflare Worker named `kursbul-vue-ui` at `https://kursbul.app`. The API is separate at `https://api.kursbul.app` (its CORS allows exactly `https://kursbul.app`). General background: the owner's guide `hosting/cloudflare-workers-and-domains.md` in everything-mds.

Files in this repo that make it work:

| File | Purpose |
|---|---|
| `wrangler.jsonc` | Worker name `kursbul-vue-ui`, assets from `./dist`, `not_found_handling: single-page-application` (so `/login` works on reload; the legal pages under `/yasal/...` and `/en/legal/...` are opened directly from the footer and from emails, so they depend on it too). No script, no `main`. |
| `public/_headers` | Copied into `dist/` by Vite. Content-Security-Policy, security headers, cache rules; also the JSON type of `/.well-known/assetlinks.json` and the no-referrer rule of `/auth/apple/android` (see [auth.md](auth.md)). |
| `vite.config.ts` | `modulePreload.polyfill = false` so `index.html` has no inline script (the CSP allows none). |

Wrangler is **not** in `package.json`; Cloudflare's build runs `npx wrangler deploy` itself.

## One-time setup (owner, in the browser)

1. Cloudflare dashboard -> **Workers & Pages** -> **Create** -> **Import a repository** (Workers Builds). Connect GitHub and grant access to **only** `kursbul-vue-ui`.
2. Project name: `kursbul-vue-ui` (must match `name` in `wrangler.jsonc`, or the deploy fails).
3. Production branch: `main`. Root directory: `/`.
4. Build command: `npm ci && npm run build`. Deploy command: `npx wrangler deploy`.
5. Before the first build: project -> **Settings -> Build -> Variables and secrets**. Add these as **plain build variables** (NOT runtime variables; Vite reads them at build time and bakes them into the bundle, so they are public):

   | Name | Value |
   |---|---|
   | `VITE_API_BASE_URL` | `https://api.kursbul.app` |
   | `VITE_GOOGLE_CLIENT_ID` | the Google OAuth web client id |
   | `VITE_APPLE_CLIENT_ID` | `com.kursbul.web` |
   | `VITE_APPLE_REDIRECT_URI` | `https://kursbul.app/auth/apple/callback` |
   | `NODE_VERSION` | `22` (Vite 8 wants Node 22.18 or newer; `24` also works) |

   If a build already ran without them, add the variables and retry the build: changing a variable does not rebuild by itself.
6. Save and deploy. Check the build log passes, then open the `https://kursbul-vue-ui.<account>.workers.dev` address. The login page should show. Reload on `/login`: it must not 404.
7. Project -> **Settings -> Domains & Routes** -> **Add** -> **Custom domain** -> `kursbul.app`. Because the domain is registered at Cloudflare, DNS records and the certificate are created for you.
8. Add `www.kursbul.app` the same way, and make it redirect to `https://kursbul.app` (a Redirect Rule in the dashboard: hostname equals `www.kursbul.app` -> dynamic redirect to `concat("https://kursbul.app", http.request.uri.path)`, status 301). Turn on **Always use HTTPS** (SSL/TLS -> Edge Certificates).
9. **Google Cloud console** -> APIs & Services -> Credentials -> the OAuth web client -> **Authorized JavaScript origins** -> add `https://kursbul.app`. (Changes can take a few minutes.) The same client id must be in the API's `GOOGLE_CLIENT_IDS`.
10. **Apple Developer**: the Services ID `com.kursbul.web` must list domain `kursbul.app` and return URL `https://kursbul.app/auth/apple/callback`.
11. Test in a private window on `https://kursbul.app`: open `/login`, reload, sign in with email, sign in with Google, sign in with Apple. Open the browser console (F12) and look for red errors.

## After setup

- A **merge to `main` is a deploy** (production). Other branches and PRs get a build check only.
- Plan: Workers free plan. Static asset requests do not count towards the Worker request limits; check the current numbers on Cloudflare's pricing page, they change.
- To change a build variable: edit it, then trigger a new build (push a commit or "Retry build").

## Branch and pull-request previews (2026-12-06)

Cloudflare builds every branch and pull request too and runs `npx wrangler preview` (its "Worker Previews"), shown as the "Workers Builds" check on the PR. That needs the `"previews": {}` block in `wrangler.jsonc`; without it the build passes and the deploy step fails (PR #24). A preview has its own address on workers.dev; sign-in with Google and Apple and API calls may not work there (origins and CORS are set for kursbul.app and localhost only), so use previews for looking at pages, not for testing sign-in.

## If something fails

| Symptom | Likely cause |
|---|---|
| Console: "Refused to load / connect ... Content Security Policy" | The CSP in `public/_headers` blocks something the app loads. Read the blocked URL in the message, decide if it is legitimate, and adjust `_headers` (do not add `'unsafe-inline'` for scripts). |
| Page blank during or just after a deploy | For a minute or two a new `/assets` file can be missing and is answered with `index.html`. `/assets/*` is therefore `no-cache` (asked again each time, never `immutable`), and `public/load-repair.js` loads the page again, at most 3 times in 10 minutes. Do not put `/assets/*` in `run_worker_first`: every file would then count toward the daily limit of the worker; files from the asset layer are free. |
| Console: CORS error calling the API | The API's `CORS_ALLOWED_ORIGINS` must be exactly `https://kursbul.app` (no trailing slash, no `www`). Check also that `VITE_API_BASE_URL` was set as a **build** variable. |
| Requests go to `kursbul.app/api/...` and return 404 | `VITE_API_BASE_URL` was empty at build time. Set it and rebuild. |
| 404 on reload of `/login` | `not_found_handling` is not `single-page-application` in the deployed `wrangler.jsonc`. |
| Google button missing / "origin not allowed" | `VITE_GOOGLE_CLIENT_ID` empty at build time, or `https://kursbul.app` not in the client's JavaScript origins. |
| Apple popup fails | Services ID domain / return URL mismatch, or `VITE_APPLE_*` empty at build time. Apple never works on localhost. |
| Deploy fails with a name error | Project name differs from `name` in `wrangler.jsonc`. |
| Build fails on engines / syntax | `NODE_VERSION` not set or below 22.18. |

## Content-Security-Policy

### Map (UI 3, 2026-12-07)

The map on Kurum > Konumlar (MapLibre GL 6.21.0, own chunk, loaded only when a location form opens) needed two changes in `public/_headers`:

| Change | Why |
|---|---|
| `worker-src 'self' blob:` (new) | MapLibre draws tiles in a Web Worker it starts from a blob address. No `unsafe-eval`, no wildcard. |
| `blob:` added to `img-src` | MapLibre hands marker and tile bitmaps around as blob addresses. `https:` and `data:` were already allowed. |

**Basemap (2026-12-11):** the maps use the public OpenFreeMap instance (https://openfreemap.org). There is no file to host, no variable to set and no key. The style addresses are one constant each in `src/components/map/mapStyle.ts`: `https://tiles.openfreemap.org/styles/positron` (light) and `https://tiles.openfreemap.org/styles/dark` (dark); the map follows the device theme. The style brings labels, sprites and fonts. The only origin needed is `https://tiles.openfreemap.org` (style, tile source, tiles, sprites, glyphs), allowed in `connect-src`; sprite images and tiles are fetched and turned into blobs, covered by `blob:` and `https:` in `img-src`; fonts are fetched as data, so `font-src` stays `'self'`. Keep `worker-src 'self' blob:`. MapLibre 6 loads its worker from a bundled asset (`src/components/map/loadMap.ts`, `setWorkerUrl`), allowed by `worker-src 'self'`.

Attribution: MapLibre's attribution control stays visible on every map (it shows "OpenFreeMap © OpenMapTiles Data from OpenStreetMap", read from the tile source); our own "© OpenStreetMap contributors" line sits under the map too. Never hide either. There is no SLA: OpenFreeMap is a free public service. If it fails, the pages still work (the map is replaced by a note or the coordinates as text). To change provider, change the two addresses in `mapStyle.ts` and the origin in `connect-src`. Map visitors' browsers contact OpenFreeMap (their IP address is visible to it); mention it in the privacy notice if the owner wants it listed.

**Fallback: self-hosted basemap.** A ready Turkey file exists outside the repo (Protomaps build 20261210, bbox 25.5,35.7,45.0,42.3, maxzoom 15, 1.68 GB, made with go-pmtiles 1.31.2 `extract`). If OpenFreeMap stops working: upload it to an R2 bucket `kursbul-maps` behind `maps.kursbul.app` (CORS: GET and HEAD, allowed headers `range` and `if-match`, exposed `etag`, `content-range`, `content-length`; use rclone, the dashboard caps uploads at 300 MB), re-add the `pmtiles` dependency after an OSV check, switch the web back to a PMTiles source and allow `https://maps.kursbul.app` in `connect-src`. No code for it is kept now.

The header lives in `public/_headers`. Google Identity Services and Apple JS are the only third-party origins allowed. If a new third-party script, frame or API origin is ever needed, ask first and update both `_headers` and this page. The first rollout is enforcing (not report-only); watch the console on the first test.
