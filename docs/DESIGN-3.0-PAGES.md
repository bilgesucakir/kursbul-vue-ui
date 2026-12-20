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
| Design page | `/design` | Skip? | Internal token page; decide later |

## Kurum paneli

| Page | Route | Status |
|---|---|---|
| Overview | `/panel` | To do |
| Courses, new course, course detail (schedule, applications, members, attendance, dues, space) | `/panel/courses...` | To do |
| Öğrenciler | `/panel/students...` | To do |
| Aidat | `/panel/dues` | To do |
| Malzeme | `/panel/equipment...` | To do |
| Başvurular | `/panel/applications...` | To do |
| Bildirimler | `/panel/notifications` | To do |
| Mesajlar | `/panel/messages...` | To do |
| İstatistik | `/panel/stats` | To do |
| Kurum bilgileri, locations, team, membership, settings | `/panel/provider...` | To do |
| New kurum | `/panel/new` | To do |

## Admin

| Page | Route | Status |
|---|---|---|
| All admin pages | `/admin...` | To do (decide whether admin gets Design 3.0 at all) |
