# kursbul-vue-ui

Web client of **Kursbul**, a Turkish platform where families and students find and apply to courses (sports, art, music, crafts & hobbies, education), and course providers publish their courses and manage applications. The web app is mainly for providers; users can use it too. The UI is Turkish.

The API lives in [kursbul-api](https://github.com/bilgesucakir/kursbul-api). Start with [docs/STATUS.md](docs/STATUS.md) to see where the project stands, and [CLAUDE.md](CLAUDE.md) for the working rules.

## Requirements

- Node.js 22 (some dependencies want 22.18 or newer; older 22.x works but npm prints engine warnings)
- The API running locally (see below) for anything beyond the login screen

## Setup

```bash
npm ci
cp .env.example .env.local     # then fill in the values you need
npm run dev                    # http://localhost:5173
```

The API is started from its own repo with the `local` profile (it listens on `localhost:8080`). In dev the Vite server proxies `/api` to it, so no CORS setup is needed. The local profile prints email codes to the API console (`verification code for account <uuid>: 123456`).

`.env.local` values (all optional for a first try; every `VITE_` value is **public** in the browser bundle, never put secrets there):

| Variable | Meaning |
|---|---|
| `VITE_API_BASE_URL` | API origin. Empty = same origin (dev proxy) |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth web client id. Empty = Google button hidden |
| `VITE_APPLE_CLIENT_ID` | Apple Services ID, e.g. `com.kursbul.web` |
| `VITE_APPLE_REDIRECT_URI` | Redirect URI registered at Apple |
| `VITE_MAP_PMTILES_URL` | Address of the PMTiles basemap file (OpenStreetMap, Protomaps) on our own storage. Empty = no map yet: the location form shows the pin's coordinates as text with a note |

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Dev server on port 5173 |
| `npm run build` | Type check (`vue-tsc -b`) then production build into `dist/` |
| `npm run preview` | Serves the production build locally |
| `npm run typecheck` | Type check only |
| `npm test` | Unit tests (Vitest, jsdom), files `src/**/*.test.ts` |

## Deploy

Hosted on Cloudflare Workers (static assets) at `https://kursbul.app`; a merge to `main` deploys. Setup, build variables and troubleshooting: [docs/deploy-cloudflare.md](docs/deploy-cloudflare.md).

More: [docs/auth.md](docs/auth.md) (login flows, token storage, Google / Apple setup, CSP).
