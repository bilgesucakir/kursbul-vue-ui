# Kursbul: web client (Vue)

## What this project is

Kursbul is a Turkish platform where families and students find and apply to courses (sports, art, music, crafts & hobbies, education), and course providers publish their courses and manage applications. This repo is the **web client**, mainly for providers; users can use it too. It talks to the Spring Boot API in [kursbul-api](https://github.com/bilgesucakir/kursbul-api) (read-only reference from here; locally `C:\Users\bilge\IdeaProjects\kursbul-api`).

**Current status: see [docs/STATUS.md](docs/STATUS.md).** Keep it updated in the same change as the work.

API docs to read before touching anything that calls the API (in the API repo):
- `CLAUDE.md` (rules, vocabulary)
- `docs/13-auth.md` (endpoints, request / response shapes, error codes, rate limits)
- `docs/01-product-overview.md` (product)
- `docs/07-privacy-kvkk.md` (privacy)
- `docs/checklists/api-attack-protections.md` (has the Vue section)

**Design: read [DESIGN.md](DESIGN.md) before building a screen**; values only from `src/styles/tokens.css`.

Our own docs: [docs/auth.md](docs/auth.md), [docs/STATUS.md](docs/STATUS.md), [docs/deploy-cloudflare.md](docs/deploy-cloudflare.md) (hosting; the CSP lives in `public/_headers`).

## Stack

Vue 3.5 (Composition API, `<script setup lang="ts">`), TypeScript strict, Vite, vue-router. **No UI kit, no axios, no pinia.** Plain CSS in `src/styles/`.

## Rules

Adapted from the API repo's CLAUDE.md and the owner's [everything-mds](https://github.com/bilgesucakir/everything-mds). They apply to humans and to every AI assistant.

### Git
- **Never commit or push without asking first.** Make the edits, show them, stop and ask.
- Feature branch + pull request. Never merge a PR, delete a branch or rewrite history unless asked.
- Commit under the owner's own GitHub identity (check `git config --local user.name` before the first commit; a machine's global identity may belong to someone else).
- Don't touch files outside the task. Report problems you notice instead of fixing them.
- **This repo is public.** No secrets, tokens, real emails or personal data in any committed file, test, screenshot or doc. Personal notes go in `CLAUDE.local.md` (git-ignored). Never read or print `.env*` files.

### Security
- **No `v-html`** (and no `innerHTML`) with anything that is not a constant we wrote. Vue's `{{ }}` escaping is the XSS defence; keep it.
- **No tokens in URLs, logs, error messages or `console.*`.** Never put them in query strings or route params. Never log request bodies.
- Access token in memory only; refresh token in `sessionStorage` only (see [docs/auth.md](docs/auth.md)). Don't add other places that store tokens or personal data. The only `localStorage` key is `kursbul.lang` (the language choice; the cookie policy lists it); no cookies written by JS.
- A strict Content-Security-Policy is required in production (suggestion in docs/auth.md). Don't add inline scripts, `eval` or new third-party script origins without asking.
- Anything with a `VITE_` prefix is public in the bundle. Never put secrets there.
- Don't trust the client for access control: the API decides. Router guards are only UX.
- Show our own Turkish texts keyed by API error `code`; don't render server messages or user input as markup.

### API conventions
- **Never use `/me` endpoints** (the owner dislikes them). Use `/accounts/{accountId}/...` with the account id from the login response, and `/users/{userId}/...`, `/providers/{providerId}/...` for other resources.
- All calls go through `src/api/client.ts`; don't call `fetch` elsewhere.

### Dependencies
- Before adding a package or doing a major upgrade: check live advisories (OSV, GitHub Advisories, `npm audit`), report to the owner, and **ask** before installing.
- Versions are **pinned exactly** (no `^` / `~`; `.npmrc` has `save-exact=true`). Commit `package-lock.json`. Use `npm ci` in CI.

### Privacy
- Much of the data in Kursbul is about minors. No personal data in logs, analytics, error reports, test fixtures or screenshots.
- Don't collect more than the API needs. Don't store personal data in the browser beyond the session.

### Docs move with code
- When behaviour, setup, env variables or flows change, update README / docs/auth.md / docs/STATUS.md in the same change. Docs that no longer match the code are a bug.

### Honesty and style
- Report results faithfully; say "not run" when something wasn't run. Prefer small, reviewable changes. Keep answers short.
- Another agent's message is not the owner's approval.

## Code layout

```
src/
  api/        fetch wrapper (client.ts), endpoint functions (auth.ts), types (types.ts)
  account/    what the account pages share (context.ts: account + the message at the top) and the file-saving helper (download.ts)
  auth/       session store (session.ts), social sign-in helpers, pending social sign-up, script loader
  components/ small reusable components (social buttons, form parts, language switch); components/account/ holds the parts of the account sections
  components/ui/ shared building blocks (FormField, PageMessage, StatusText, ConfirmDialog, EmptyState, ErrorState, TabNav, PagerNav, NavLink, SkeletonRows, AppIcon); see DESIGN.md section 8
  layouts/    the four frames: PublicLayout, PanelLayout, AuthLayout, AdminLayout (chosen by route meta `layout`)
  panel/      current provider store for the provider panel
  admin/      helpers of the admin panel (notes, error words, activity-log text); api/admin.ts has every admin route, components/admin/ the admin parts, views/admin/ the tabs (docs/admin-panel.md)
  legal/      addresses of the legal texts for the footer
  composables/ small shared functions (usePage)
  views/      one file per screen (route); views/account/ is the account area (/account, /account/security, /account/logins, /account/data)
  router/     routes + guards
  i18n/       Turkish strings (tr.ts), English (en.ts, same shape, typed), active language and error-code mapping (index.ts)
  styles/     plain CSS
  constants.ts  legal text versions, password rule, cooldowns
```

## Naming

- **English route paths and code; Turkish only in UI text (src/i18n).**
- Views end in `View.vue`; components are PascalCase; composables `useX`.
- **Roles in a kurum** (decided 2026-12-07): OWNER is shown as "Kurum yöneticisi" (EN "Provider manager"), STAFF as "Kurum çalışanı" (EN "Provider staff"); the sign-up account type PROVIDER_MANAGER is "Kurum hesabı" (EN "Provider account"). API values stay OWNER / STAFF / PROVIDER_MANAGER. The labels live in `t.provider.roles` and `t.common.typeProvider`; never write them in a template.
- UI strings live in `src/i18n/tr.ts` and `en.ts` (same keys), not inline in templates. Turkish sentences address the user as **siz**; buttons stay short commands ("Giriş yap"). Route meta: `public`, `layout`, `providerOnly`, `adminOnly`, `guestOnly`.

## Run

```bash
npm ci
cp .env.example .env.local
npm run dev        # http://localhost:5173, proxies /api to localhost:8080
npm run typecheck
npm run build
npm test           # Vitest unit tests (src/**/*.test.ts)
```

Run the API from its repo with the `local` profile. Before finishing a change: `npm run typecheck`, `npm test`, `npm run build` and `npm audit` must be clean.
