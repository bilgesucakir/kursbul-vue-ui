# Project Status: web client

Kursbul web client (Vue). **Read this first if you're new.** It says what's done, what's next and how to contribute. Updated in the same change as the work it describes.

_Last updated: 2026-12-07_

## 1. Where we are

| Step | Status | Notes |
|---|---|---|
| Project skeleton (Vite, Vue 3, TS strict, router, pinned deps) | Done | `npm run typecheck` and `npm run build` pass; `npm audit` shows 0 vulnerabilities |
| API client (fetch wrapper, typed errors, one refresh retry) | Done | `src/api/` |
| Session store (access token in memory, refresh token in sessionStorage) | Done | `src/auth/session.ts`; decision in [auth.md](auth.md) |
| Screens: login, register, verify email, forgot password, social sign-up, home | Done, not yet tried against a running API by a person | |
| Google sign-in | Built, needs `VITE_GOOGLE_CLIENT_ID` to try | Button hidden when empty |
| Apple sign-in | Built, only works on `kursbul.app` | Disabled on localhost |
| Live site | **Deployed 2026-12-03** at https://kursbul.app (Cloudflare Worker `kursbul-vue-ui`) | Google and Apple sign-up + login tested by the owner on 2026-12-03 and checked in the database; email sign-up with code still to test |
| Feature screens | Planned as UI steps 1–11 (section 3) | After the API has them |

## 2. Done so far

| Date | What |
|---|---|
| 2026-12-02 | Skeleton and all auth screens (Turkish UI), router guards, docs |
| 2026-12-02 | Product renamed from Courseman to Kursbul (names, domains kursbul.app / api.kursbul.app, Apple Services ID com.kursbul.web, repo names) |
| 2026-12-03 | Cloudflare Workers deploy prepared: wrangler config, CSP and cache headers, API base URL joining, deploy guide (PR #16, `cbb5f56`) |
| 2026-12-03 | Form checks matching the API (`src/validation.ts`): names (not empty or spaces only, start with a letter, only letters / spaces / `'` `-` `.`), email shape, password rule, birth date complete and 18+; messages under each field, the form is not sent until all pass |
| 2026-12-03 | Birth date picked as Gün / Ay / Yıl dropdowns (`BirthDateSelect`) instead of the browser date box, which showed mm/dd/yyyy in an English browser; years start 18 years back; impossible dates (31 Şubat) flagged |
| 2026-12-03 | Worker renamed to `kursbul-vue-ui` to match the Cloudflare project (`c6e2608`); guide updated |
| 2026-12-03 | **Live:** Cloudflare Worker `kursbul-vue-ui` built from `main` (Workers Builds, own API token), custom domain `kursbul.app`; build variables `VITE_API_BASE_URL`, `VITE_GOOGLE_CLIENT_ID`, `VITE_APPLE_CLIENT_ID`, `VITE_APPLE_REDIRECT_URI`, `NODE_VERSION=22` set in Cloudflare |
| 2026-12-06 | **Design system decided** ([DESIGN.md](../DESIGN.md)): cobalt on white and neutral greys, Alegreya Sans at 18px, 4px corners, dark theme following the device, course rows with a photo, provider panel with a left menu. Values in `src/styles/tokens.css`; the existing screens use them. Font self-hosted from `@fontsource/alegreya-sans` 5.3.0 (OFL; 5.3.1 skipped: published the same day), licence in `public/licenses/`; `npm audit` 0 vulnerabilities |
| 2026-12-06 | **UI 1 built (except tests):** public, panel and sign-in frames; public home (`/`) and `/account`; panel menu with provider from `GET /accounts/{accountId}/provider`; placeholder pages for every planned route; shared parts in `src/components/ui/` (see [DESIGN.md](../DESIGN.md) section 8); own SVG icons; English strings (`src/i18n/en.ts`, choice saved in `localStorage` key `kursbul.lang`); not-found page, loading bar, focus to the page title; `/design` parts page in dev only |
| 2026-12-06 | **Tests:** Vitest 5.1.1 + @vue/test-utils 2.6.0 + jsdom 29.1.1 (dev only; `npm test`). jsdom 31 needs Node 22.22+, so 29.1.1 until local Node is updated. `overrides` pin minimatch 11.0.10 and glob 15.0.0 (moderate advisories in a test-only dependency of @vue/test-utils). First tests: strings TR / EN have the same keys, FormField label and error wiring, statuses as words, empty state. npm 10.9 needs `--legacy-peer-deps` to add vitest (npm bug with optional peers); `npm ci` works without it |
| 2026-12-06 | **Turkish uses siz** (owner decision): every sentence in `src/i18n/tr.ts` changed from sen to siz ("Hesabınız yok mu?", "tekrar deneyin"); buttons and menu items stay short commands ("Giriş yap"). Rule in [DESIGN.md](../DESIGN.md) section 6 |
| 2026-12-06 | **UI 2 built (account area under `/account`):** profile (names, phone; email and verified status), security (change password, change email in the API's steps, session list with "end this session" and "sign out everywhere"), sign-in methods (list, link Google / Apple, unlink with a dialog), my data (download as JSON, delete account). New API calls in `accountApi` (`src/api/auth.ts`) and `apiBlob` in `src/api/client.ts` (the export is saved from a temporary object URL; the token only travels in the header). Messages sit at the top of the page (`src/account/context.ts`); a message that must survive a page change (after password change, sign out everywhere, deleting the account) uses `src/auth/flash.ts`. Web sign-ins now send `deviceLabel: "Web"` so the session list has a name. New error codes in `errors.byCode` (tr and en). Tests: download helper (no token in the address, object URL revoked), account menu, password form. **Not done:** real terms / privacy texts (no lawyer text yet), editing the home location and the email language (needs the city lists, UI 5) |
| 2026-12-06 | **One 960px frame** for header, page and footer (same left and right edges, after Letterboxd's 950px; replaces the 1040px site and the short-lived centred 760px column); menu links grouped on the right; header a little taller. Navigation follows the decided user area (API doc 05 / 03): header **Kurs ara, Kurslarım, Başvurularım, Mesajlar**; account menu **Profilim, Kaydettiklerim**, Kurum paneli, Çıkış. New placeholder `/my-courses` |
| 2026-12-06 | **Two sides by account type:** provider managers land on `/panel` after sign-in, their header shows **Kurum paneli** (no Kurslarım / Başvurularım / Kaydettiklerim; those routes send them to the panel), the panel wordmark carries a small **Kurum** tag. Web and mobile navigation written down in [DESIGN.md](../DESIGN.md) section 6. Admin panel spec: [admin-panel.md](admin-panel.md) |
| 2026-12-06 | **Provider panel structure decided:** left menu Genel bakış, Kurslar, Başvurular, Mesajlar, İstatistikler, **Kurum** (Bilgiler, Konumlar, Ekip, Üyelik, Ayarlar under `/panel/provider/...`); the panel keeps the same site header as the public pages (`SiteHeader`), so Kurs ara, Kurum paneli, TR/EN and Hesap are always on top. For managers the wordmark is the lockup "kursbul **Kurumlar / için**" on two lines and goes to the main page. Fixed `NavLink`: the current page was never marked, because Vue turned the missing `current` prop into `false`. DESIGN.md section 6 item 12 |
| 2026-12-06 | **Course discounts (İndirim) planned:** the kurum sets percent or amount off a course price, optional end date, display only; struck-through old price on search rows and the course page; search filter "İndirimli kurslar". Not "kampanya" (sponsor deals). [tabs/panel-courses.md](tabs/panel-courses.md) 3a, [tabs/course-search.md](tabs/course-search.md); API docs 02, 16, 18 |
| 2026-12-06 | **Owner review of the side docs:** staff can do everything except manage the team, buy the plan and delete the kurum; read state for applications and messages is one per kurum (opening clears it for everyone, nobody is tracked); every provider list can be sorted; **promotions are sponsor deals for users** on their own page ([tabs/promotions.md](tabs/promotions.md)), entered by the admin, not tied to kurums or courses; A6 decided (admin never sees health data). API changes listed in the API STATUS section 4 item 5 |
| 2026-12-06 | **Docs by side and tab:** [sides/user.md](sides/user.md), [sides/provider.md](sides/provider.md) (the Kurum paneli in detail, with its design plan), one page per tab in [tabs/](tabs/). Admin spec updated with the owner's answers (A1–A5, A7 decided; A6 health data open), Branşlar (was Dallar), Başvurular, edit everywhere, messages by course and provider, Kampanyalar. **Maps decided:** web MapLibre with our own OpenStreetMap basemap on R2 (dependency still to be approved), iOS MapKit, Android Google Maps. **Promotions** planned (API doc 28). Register: consent guard in code too, form rules in [auth.md](auth.md) with tests. 404 shows only "Sayfa bulunamadı" |
| 2026-12-06 | `wrangler.jsonc` gained an empty `previews` block: Cloudflare now builds a preview for every branch and pull request (`npx wrangler preview`), and that failed without it (PR #24 check) |
| 2026-12-07 | **Legal texts published on the site:** the ten texts from `kursbul-api/docs/legal` copied unchanged to `src/legal/texts/{tr,en}/` (see the README there: copy changes in the same round, never edit one side). Routes `/yasal/kullanim-kosullari`, `/yasal/aydinlatma-metni`, `/yasal/acik-riza`, `/yasal/veli-beyani`, `/yasal/cerez-politikasi` and `/en/legal/terms-of-use`, `privacy-notice`, `health-data-consent`, `guardian-declaration`, `cookie-policy` (the API's `LegalProperties` defaults, so the footer links work); public, in the public frame; the address decides the language of the text, the page around it follows the interface language, with a link to the other language. Rendered without `v-html`: own small parser (`src/legal/markdown.ts`) into typed blocks, drawn by `LegalText.vue`; links between texts become router links, `https:` links open with `noopener noreferrer`, anything else is plain text. The "Son güncelleme: [YAYIN TARİHİ]" line shows "Sürüm: {version}" from `GET /legal/versions` instead. Tests: parser and all ten files. Not yet looked at in a browser by the owner |

| 2026-12-07 | **UI 3 (Kurum) built:** `/panel/new` (create the kurum, or "Davet kodum var"; the code field exists only here, and a manager who already has a kurum is sent to `/panel`), Bilgiler (all sections, logo and cover upload, key people, disability work, monthly summary email owner only, service areas for individual tutors), Konumlar (list, form with "Haritada bul", draggable pin, "Tam adresi göster" only with a pin, accessibility, suggested transit stops, "Ana konum", delete with `LOCATION_IN_USE`), Ekip (members, roles, invitations, plan limit before inviting; staff see a note), Üyelik (read only, buying is in the app), Ayarlar (delete with password or emailed code; hidden from staff). **Roles** are shown as "Kurum yöneticisi" / "Kurum çalışanı" (EN Provider manager / Provider staff; API OWNER / STAFF) and the person's own role sits under the kurum name in the menu; the sign-up account type `common.typeProvider` is now "Kurum hesabı" / "Provider account" (used only in the account-type select at sign-up and social sign-up; it reads well there). New packages **maplibre-gl 6.21.0** and **pmtiles 4.5.0** (owner approved; OSV clean, `npm audit` 0). `MapPicker` is its own lazy chunk and shows the coordinates plus a note while `VITE_MAP_PMTILES_URL` is empty. CSP: `worker-src 'self' blob:`, `blob:` in `img-src` ([deploy-cloudflare.md](deploy-cloudflare.md)). `client.ts` sends a FormData as multipart. Tests for the API wrappers, form checks, error codes, owner vs staff, redirect from `/panel/new`, MapPicker fallback. **Not done:** venue photos (doc 25), map text labels, course names in the `LOCATION_IN_USE` message (the API does not send them), the public kurum page `/providers/:id` (UI 6; the link on Bilgiler leads to the not-found page until then) |
| 2026-12-07 | **UI 3 fixes after the browser test:** fields inside `FormField` fill the form width (the width rule only knew `.field`); Ekip: "(siz)" has a gap, no "Rolü değiştir" on the only owner, heading "Ekip üyeleri", limit texts say team members (the API limit counts both roles plus open invitations); Üyelik: no repeated "Ücretsiz dönem", row "Ekip üyesi", before launch "1 kullanılıyor · lansmandan sonra en çok 10"; Ayarlar speaks of team members; panel menu tabs are one scrollable row each on narrow screens (current tab scrolled into view) |

## 3. UI steps (web)

The API is finished first (API steps 1–9 in the API repo's `docs/STATUS.md`). Each UI step starts when the API step it needs is done. Every step is a card on the board (prefix `[FE]`).

| # | Step | Needs API step | Status |
|---|---|---|---|
| UI 1 | **App shell and building blocks:** layout and navigation, form components, error and loading states, no toasts (messages at the top of the page), responsive design, accessibility, English strings file, test runner choice | – | ✅ Built (2026-12-06), checked in the browser; tests with Vitest |
| UI 2 | **Account:** profile, change password, email change, sessions, linked logins (Google / Apple link and unlink), log out everywhere, download my data, delete account; real terms / privacy texts and versions | Auth (done) | ✅ Built (2026-12-06), not yet tried against a running API; **left open: the real terms / privacy texts and their versions** (wait for the lawyer, see section 5) |
| UI 3 | **Providers:** create and edit the provider page, managers (owner / staff, invites), locations with accessibility and a map, service areas | 1, 2 | ✅ Built (2026-12-07), not tried against a running API; map waits for the basemap file on R2 (`VITE_MAP_PMTILES_URL`) |
| UI 4 | **Courses (provider side):** create and edit courses with the type rules (Eğitim grades, sports-only fields), schedule, fees, equipment, publish | 1, 3 | ⏳ Open |
| UI 5 | **Users and applicants:** profile, the people a user acts for (children), branch interests | 4 | ⏳ Open |
| UI 6 | **Search and course page:** filters (type, branch, lesson format, age / grade, distance), list and map, course page | 5 | ⏳ Open |
| UI 7 | **Applications:** apply flow (user), application inbox and status changes (provider) | 6 | ⏳ Open |
| UI 8 | **Course space:** announcements, events, notifications | 7 | ⏳ Open |
| UI 9 | **Chat, reviews, reports** | 8 | ⏳ Open |
| UI 10 | **Provider stats dashboard and admin pages** (admin panel spec: [admin-panel.md](admin-panel.md); needs a small API step first, its section 9) | 9 | ⏳ Open |
| UI 11 | **Deploy to `kursbul.app`:** hosting, Content-Security-Policy, Google and Apple sign-in tested there | API deploy | 🔄 Deployed (2026-12-03, `kursbul.app` live); left: owner tests email, Google and Apple sign-in there and checks the browser console for CSP errors |

Mobile apps (Swift iOS, Kotlin + Jetpack Compose Android) start after the web app; they are `[Later]` cards on the board.

## 4. Next steps

1. **Owner, next session: test on https://kursbul.app** in this order: email sign-up / login (codes now come by email through Brevo), Google, Apple. Keep F12 → Console open; red CSP errors mean `public/_headers` needs a fix. Report results so UI 11 can be closed.
2. Google Cloud: the web client must list `https://kursbul.app` as an authorized JavaScript origin (client rename to "Kursbul Web" and consent screen app name "Kursbul" optional).
3. Finish the API (API repo, steps 4–9). UI work starts with UI 1 when the owner says so.

## 5. Open decisions

- Refresh token in an httpOnly secure cookie instead of sessionStorage: needs an API change (see [auth.md](auth.md)).
- Test runner and linting: not chosen; each new package needs an advisory check and approval first (part of UI 1).
- **Later (owner decision 2026-12-03):** real terms of use and privacy notice (KVKK Aydınlatma Metni) texts, linked from the consent checkboxes on both sign-up forms, with their versions. `src/constants.ts` has placeholder versions until then (part of UI 2; needs the KVKK legal check first).
## 6. How to contribute

1. Read [../CLAUDE.md](../CLAUDE.md) (rules) and [auth.md](auth.md).
2. `npm ci`, copy `.env.example` to `.env.local`, run the API with the `local` profile, `npm run dev`.
3. Work on a feature branch, small steps. Ask before commit / push. Open a PR.
4. Before the PR: `npm run typecheck`, `npm run build`, `npm audit`. Update the docs in the same change.
