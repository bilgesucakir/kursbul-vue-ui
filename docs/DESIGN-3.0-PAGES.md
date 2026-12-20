# Design 3.0 — page by page

The redesign (palette "Arena", owner decision 2026-12-18) is done one page at a time, so this list makes sure no page is skipped.
Guide: `kursbul-vue-ui/design-proposals/DESIGN-3.0.md`. A page is on Design 3.0 when its route has `meta.design3` and the view wraps itself in `.d3-theme d3-page`.
Keep this file up to date with every page: status, date, and the owner's decisions for that page.

Status: **Done** (owner approved) · **Built** (waiting for the owner's look) · **In progress** · **To do** · **Skip** (stays as it is, with the reason).

Going back: before Design 3.0 is merged, main gets the tag `design-v2`; Design 3.0 is merged as one merge commit. The pages were rewritten in place, so removing `design3` from a route alone does NOT bring the old page back.

## Shared parts

| Part | Status | Notes |
|---|---|---|
| Site header on the navy band (`SiteHeader.vue`) | Done | Two-colour wordmark ("kurs" white, "bul" blue) until the owner's logo E sketch arrives |
| Hesap drop-down (desktop) | Built | Card with a blue top bar, pill rows, Çıkış yap in red |
| Phone menu (Menü) | Built | Same look as the Hesap drop-down |
| Status pills (`StatusText`) | Done | Filled theme colours inside `.d3-theme`: Gönderildi sky, İnceleniyor blue, Seçme yellow, Kabul green, Kabul edilmedi / Çıkarıldı coral, Ayrıldı orange, Geri çekildi grey |
| Course finder pop-up | Done | Chevron steps (7 questions: + days, budget), multi-pick branches, wider window, navy top band |
| Filter window (Kurs ara) | Done | Centred two-pane window, tabs on the left |
| Map (`PinMap`, `SearchMap`) | Done | Blue pins and clusters, rounded pop-up, list rows under the map |
| Footer | To do | |
| Custom loading (football, book, guitar shapes) | To do | See DESIGN-3.0.md |
| Logo E | Waiting | Owner sends a Canva sketch |

## User side

| Page | Route | Status | Notes |
|---|---|---|---|
| Kurs ara | `/courses` | Done | Finder card on the right; Ara restored; type chips hidden from the active filters |
| Course page | `/courses/:id` | Done | Heart right after the name; green Mesaj gönder (not bold); phone Başvur bar only after the card's Başvur scrolls away. Idea (not decided): a different faint drawing on the band per course type |
| Başvur | `/courses/:id/apply` | Done | Five steps; no "N adım daha"; age line only when outside the course's range (red); summary labels above values |
| Kurum page | `/providers/:id` | Built | Kurslar first, 10 per page with page numbers; Kısaca full width; Harita heading with its own bar; map loads with the venue pins (checked 2026-12-19). Waiting for the owner's look |
| Başvurularım | `/applications` | Done | Filter pills with status-colour dots, type-coloured cards, "Başvuru nasıl ilerler?" side card |
| Başvuru detayı | `/applications/:id` | Done | Green "Başvurunuz gönderildi" card; İşlemler heads the side card; status shown once |
| Kurslarım | `/my-courses` | Built | Type-coloured cards (one course spans the width), Kurs alanı info card. Open: kurum name as a link (API adds `providerId`) |
| Kurs alanı | `/my-courses/:courseId` | Done (owner OK 2026-12-19) | New: weekly Ders programı table with week arrows (opens on this week), Yoklama, Aidat (period, past payments, payments to do). API endpoints being added on `feat/member-space-data` |
| Davet kodu ile katıl | `/my-courses/join` | Built | Band with h1 and lead, back link to Kurslarım; code form card (big centred spaced code field, blue button); info box (yellow top bar, 3 points) beside it from 960px; step 2 shows the course name on the band. Tokens `--d3-w-join*`, `--d3-h-code`, `--d3-fs-code`, `--d3-ls-code`. |
| Kaydettiklerim | `/saved` | Built | Navy band with "Kaydettiklerim" and the count ("N kurs kaydettiniz") beside it; the saved courses are the same `CourseRowD3` rows as in Kurs ara (type colour, heart filled in `--d3-saved`) on a card over the band, with the pager. The heart removes the row and the "Geri al" message stays at the top as before (the "Kaydedildi: tarih" note and the Kaldır button are gone). Empty: round coral heart badge, "Henüz kurs kaydetmediniz.", one line on the heart, blue Kurs ara button. No type filter (paging is on the server). No new tokens |
| Bildirimler | `/notifications` | Built | Navy band with "Bildirimler" and a "Tümünü okundu işaretle" pill; rows with a small round kind badge (blue başvuru, green mesaj, yellow duyuru/etkinlik, orange aidat, coral iptal/ret, sky yeni kurs, grey other), unread = coral dot + field background + bolder title, "›" chevron; day labels Bugün / Dün / date; small Tümü / Okunmamış switch at the right; empty state with a bell. The kurum panel page keeps its look (no .d3-theme). |
| Mesajlar | `/messages`, `/messages/new`, `/messages/:id` | Built | Navy band, two panes from 960px (list rows with logo, unread dot and count pill; thread with blue/field bubbles, round send button). On phones an open conversation has a short band with only the way back. New message: centred card with the kurum logo. The panel (`/panel/messages`) shares the view and parts but stays on the old look: all D3 styles sit under `.d3-theme`, which only the user side gets |
| Profilim and its tabs | `/account` (+ notifications, interests, blocked, security, logins, data) | Built | Navy band with the title, the person (initials badge, name, e-mail) and the seven tabs as pills (current blue; one scrolling line on phones). Tabs sit on the band because 7 pills wrap cleanly there and the form column keeps its width. Each section is one card with a coloured bar before its title; danger sections (Hesabı sil, Engellenenler, oturumları kapat) have the coral bar and coral buttons. Notification switches are rounded rows; Dil and Tema are two segmented tracks side by side. Rows (Engellenenler, Giriş yöntemleri, Oturumlar) sit on field-coloured rounded rows. Not yet seen signed in. |

## Sign-in and public

| Page | Route | Status | Notes |
|---|---|---|---|
| Home | `/` | Built | Navy hero with big search and course finder; five type blocks with live branch counts and hover motion; what you can do; four application steps; location and transport illustration; closing band (signed out: Kayıt ol, Giriş yap; signed in: Kurslarım, Başvurularım). |
| Giriş yap | `/login`, `/login/two-factor` | Built | Shared frame `components/AuthFrame.vue`: navy band with court lines and the five-colour stripe holding the wordmark, the title and one short line (`authLead`), then one centred card (`--d3-w-auth`) rising over the band like Kurslarım; fields, pill buttons and blue links come from the theme. `AuthLayout` honours route meta `design3`. Google and Apple buttons are full-width pills with their brand marks; the two-factor code is one field with a recovery-code switch. |
| Kayıt ol | `/register`, `/social-signup`, `/verify-email` | Built | Same frame; names on one line on wide screens, one column on phones; the verify code field keeps its centred digits. |
| Şifremi unuttum | `/forgot-password` | Built | Same frame; the lead changes between the request step and the code step. There is no separate reset-password route. |
| Not found | `/:pathMatch(.*)*` | Built | Navy band with a yellow "404", the title, one line, and Kurs ara (blue) + Ana sayfa |
| Legal texts | Kullanım Koşulları, Aydınlatma Metni, Çerez Politikası and the other texts (`LegalView.vue`) | Built | Serious: navy band with the title and the language link, no court lines; one white reading card (about 70 characters wide) over it; one blue bar before each h2, ink body text, blue links, tidy lists and tables, no type colours. |
| Design page | `/design` | Skip? | Internal token page; decide later |

## Kurum paneli

**Style note for the panel pages ("quiet" Design 3.0).** The panel is a work tool: the Design 3.0 colours, calmer than the user pages.

- **The frame does the colours.** `PanelLayout.vue` wraps everything in `.d3-theme .d3-quiet .d3-page`. `.d3-theme` re-points the shared tokens (`--surface`, `--field`, `--ink`, `--primary`, `--primary-soft`, radius...) to Design 3.0, so `.btn`, fields, selects, `.surface`, `.table-frame`, `table.rows`, chips, `FilterBar`, pills already look right. `.d3-quiet` (tokens.css) then makes the shapes calmer: buttons and fields 36px high (44px on touch screens) with a 12px corner (not the 24px pill), cards keep the 16px corner. A page needs NO extra theme class and no colours of its own: use the tokens (`--surface`, `--field`, `--muted`, `--primary`, `--d3-type-*`), never raw hex.
- **Site header and menu.** The panel routes have `design3` meta, so the site header is the navy band. The menu is one navy card (sticky on wide screens, behind a "Menü" button on phones); the open page is blue (`--d3-action`), new-application count is a coral badge. Do not touch it per page.
- **Page head.** `PageHeader` (title, optional lead, actions on the right): no band, no court lines, title at `--fs-title` (1.5rem, bold). Actions: at most one filled blue `.btn`, the rest `.btn secondary`; destructive is `.btn danger`. Never `.btn block` or full-width pills, never a second hero.
- **Surfaces.** Group things in a white `.surface` / `.table-frame` card on the pale page (`--d3-page`); a card title is `h2` at `--fs-item`, 14px padding (`--s4`). Type colours are small accents only: a dot (`--s3` round), a count badge, a pill. Colour is never the only signal; the word is written.
- **Rows.** Compact: `padding: var(--s2) var(--s3)`, `border-radius: var(--radius)`, hover `--field`, no lines or dividers. Tables: `table.rows` inside `.table-frame` (already compact under `.d3-quiet`), the row action a `.btn quiet` or `.btn secondary`. Status: `<StatusText>` / `.pill` (filled with type colours, regular weight under `.d3-quiet`).
- **Buttons.** `.btn` (blue, regular 36px), `.btn secondary` (soft blue), `.btn danger` (coral soft), `.btn quiet` (text). A row's action is a small soft button at the right, not a big one.
- **Sizes.** `tokens.test.ts` forbids raw px/rem in components: new sizes become `--d3-*` tokens in tokens.css (2px = `calc(var(--s1) / 2)`), breakpoints only `max-width: 599px`, `min-width: 960px`, `max-width: 959px`.
- **Do not:** eyebrows or uppercase labels, gradients, glow, "→" in buttons, giant headings, hero bands on a panel page, `:global(.x) .y` in scoped CSS, changing course-type icons. Keep every `data-test`, validation and dialog.
- **Shared quiet rules** (end of `main.css`, all under `.d3-quiet`): pill tabs (`TabNav`), alerts in D3 soft blue/green/yellow/coral, green buttons (`.go`, `.contact`, `.excel`) in the sports green, readable error text (`--d3-error-text` drives `--error`).
- **Colour pass (owner 2026-12-20).** Quiet but themed: the five type colours as small marks that carry meaning, text stays ink. Kit at the end of `main.css`: `.tone-ok/wait/bad/eq/info` and `.tt-*` (a course's type, via `typeTone()` in `src/panel/typeTone.ts`) set `--tc`; `.tdot` dot, `.cbadge` soft count badge, `.tile` soft stat tile with a slim bar, `.tbar` slim left bar, `.hdot` heading dot. Waiting/new = yellow, overdue/absent/rejected = coral, lent equipment = orange, present/paid/active = green; the side menu has one coloured icon per item (current item blue/white). Main buttons carry an `AppIcon` (plus, check, download, upload, x-circle, send, apply, leave, filter, search). Delete-type buttons use `.btn.rm` (coral text and icon). Panel filter selects sit on one line on wide screens; Bildirimler's mark-all button sits at the right of the Tümü / Okunmamış row.
- **Reference page:** `src/views/panel/OverviewView.vue`.

| Page | Route | Status |
|---|---|---|
| Overview | `/panel` | Built: a white card per group (dot and count in a type colour: Bekleyenler coral, Kurslar sky, Kurum orange), compact rows, one soft button each; the frame is built for all panel pages |
| Courses, new course, course detail (schedule, applications, members, attendance, dues, space) | `/panel/courses...` | Built: quiet D3 (section cards with small type-colour dots, compact rows, 36px buttons, pill tabs); one shared pill-tab style for every panel tab row |
| Öğrenciler | `/panel/students...` | Built: quiet D3 (section cards with small type-colour dots, compact rows, 36px buttons, pill tabs) |
| Aidat | `/panel/dues` | Built: quiet D3 (section cards with small type-colour dots, compact rows, 36px buttons, pill tabs) |
| Malzeme | `/panel/equipment...` | Built: quiet D3 (section cards with small type-colour dots, compact rows, 36px buttons, pill tabs) |
| Başvurular | `/panel/applications...` | Built: quiet D3 (section cards with small type-colour dots, compact rows, 36px buttons, pill tabs); the detail's answers, outcome and history are quiet cards (user-side detail unchanged), Kabul et is the D3 green |
| Bildirimler | `/panel/notifications` | Built: panel side quiet, user side unchanged |
| Mesajlar | `/panel/messages...` | Built: panel side quiet, user side unchanged |
| İstatistik | `/panel/stats` | Built: quiet D3 (section cards with small type-colour dots, compact rows, 36px buttons, pill tabs) |
| Kurum bilgileri, locations, team, membership, settings | `/panel/provider...` | Built: quiet D3 (section cards with small type-colour dots, compact rows, 36px buttons, pill tabs) |
| New kurum | `/panel/new` | Built: quiet D3 (section cards with small type-colour dots, compact rows, 36px buttons, pill tabs) |

## Admin

| Page | Route | Status |
|---|---|---|
| All admin pages | `/admin...` | To do (decide whether admin gets Design 3.0 at all) |
