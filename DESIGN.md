# Kursbul design

Decided by the owner on 2026-12-06. Read this before building or changing a screen. The values live in [`src/styles/tokens.css`](src/styles/tokens.css) and the shared parts in [`src/styles/main.css`](src/styles/main.css); never write a colour or size into a component. The iOS and Android apps use the same values.

The proposal page these decisions came from: https://claude.ai/artifact/6G8PdoueVcjsZhqdxQi6x4 (private to the owner).

## 1. Who uses it and what for

- **Parents and adult students** search for courses, save them and apply, mostly **on phones**.
- **Course providers** (clubs, schools, municipalities, individual teachers) publish courses and handle applications, mostly **on computers**.

Both sides must work on both. The site is a calm tool, Turkish first; the colour comes from course photos, not from decoration.

## 2. Colours

One brand colour, **cobalt** (the blue of İznik tiles), for actions, links and the selected item. Everything else is neutral grey. Dark theme from the start, following the device setting.

| Token | Use | Light | Dark |
|---|---|---|---|
| `--bg` | page background (white) | `#FFFFFF` | `#121519` |
| `--sunk` | table headers, quiet areas | `#F4F5F7` | `#0D1013` |
| `--surface` | panels, inputs | `#FFFFFF` | `#1A1E24` |
| `--ink` | text | `#1A1F26` | `#E8EBEF` |
| `--muted` | secondary text | `#56606C` | `#A3ACB7` |
| `--line` | dividers | `#DDE1E6` | `#2C323A` |
| `--control` | borders of fields and checkboxes | `#7D8691` | `#7D8691` |
| `--primary` | actions, links, selected | `#1F448C` | `#9DB8F0` |
| `--primary-hover` | hover | `#183770` | `#B9CDF5` |
| `--on-primary` | text on a primary button | `#FFFFFF` | `#0E1F40` |
| `--primary-soft` | current menu item, info message | `#EAF0FA` | `#1C2A45` |
| `--error` | errors, deleting | `#B3261E` | `#F2B8B5` |
| `--success` | accepted, saved | `#1B6E3A` | `#8FD19E` |
| `--error-soft` / `--success-soft` | error / success message background | `#FBECEB` / `#E8F4EC` | `#3A1D1C` / `#15291C` |
| `--warning` / `--warning-soft` | warning text / background | `#7A4F00` / `#FFF4DB` | `#E8C06A` / `#33280F` |

All text colours reach 4.5:1 on their background and `--control` reaches 3:1, in both themes (checked on the proposal page). The Apple sign-in button keeps Apple's own black / white.

## 3. Type

- **Alegreya Sans** (SIL Open Font License), weights 400 and 700; 800 only for the `kursbul` wordmark. It has every Turkish letter. It looks small, so the base size is **18px**.
- **Self-hosted** (the CSP allows only our own fonts) from the npm package `@fontsource/alegreya-sans` (pinned 5.3.0), imported in `src/main.ts`: only the latin and latin-ext files of weights 400, 700 and 800 (about 23 kB each). The licence is served at `/licenses/alegreya-sans-OFL.txt` (`public/licenses/`).
- Sizes: page title 2rem, section 1.55rem, list item 1.2rem, text 1rem, small 0.85rem. Inputs never below 16px (iPhones zoom in).
- Sentence case everywhere; no all-capital labels. `lang="tr"` so İ / ı are right.

## 4. Spacing, shape, layout

- Spacing steps 4, 8, 12, 16, 24, 32, 48px (`--s1` … `--s7`).
- Corners **4px** on fields, buttons and panels; nothing fully round. 1px dividers; a shadow only on dialogs.
- Widths: **one 960px frame** shared by header, page and footer, so the wordmark, page text and footer start at the same left edge and the menu ends at the same right edge (like Letterboxd's 950px frame). Header: wordmark left, links grouped on the right with language and account; the signed-in header fits on one line in Turkish and English down to 900px. Inside the frame, forms stay 560px and paragraphs 680px, sign-in card 448px (every control in it 400px wide, the widest Google draws its button), reading text 680px. Fields fill their column. Anything tappable is at least 44px tall.
- The language switch is plain words (TR EN) in the header, the active one in ink; the account button and the phone menu button have no border. In dark mode field borders use the dimmer `--control` (#5f6873, still 3:1).
- **Public site:** header with the wordmark and a few links; phones first.
- **Provider panel:** a **left side menu** (wordmark, provider name, Genel bakış, Kurslar, Öğrenciler, Aidat, Malzeme, Başvurular, Mesajlar, Konumlar, Ekip, Üyelik, Ayarlar, with counts), which becomes one sideways-scrolling row at the top on narrow screens (the Kurum pages get a second row below it); tabs never wrap, the current one is scrolled into view, each is 44px tall.
- **Course lists:** rows divided by lines, **with a photo** on the left (4:3), title, provider and district with distance, type · format · age · days, price on the right.

## 5. Parts that repeat

- **Buttons:** one primary per screen; secondary for other choices; a quiet underlined button for “Vazgeç”; red only for deleting. While working the button says so (“Gönderiliyor…”).
- **Fields:** label above, “(isteğe bağlı)” on optional ones, hint or error under the field. Errors say how to fix it.
- **Messages:** a soft tinted block with no outline (changed 2026-12-07: outlines looked heavy): info (soft cobalt), success (soft green), error (soft red), warning (soft amber). Filter links in a row are separated by space, not dots. **No toasts:** nothing floats or disappears by itself. A message sits at the top of the content area, is announced to screen readers, and stays until the next action.
- **Statuses:** always a word, with a small outline icon; colour only helps (Kabul edildi green, Reddedildi / Geri çekildi grey).
- **Delete confirmation:** one dialog that names the item and what goes with it, “Bu işlem geri alınamaz.”
- **Empty states:** say why it's empty and offer the one next step as a button.
- **Tabs** with a cobalt underline; **pages** (Önceki 1 2 Sonraki), not endless scrolling.

## 6. How screens behave

1. Turkish first; English is a translation and never sets the layout. UI text in `src/i18n`.
   Turkish addresses the user as **siz** (decided 2026-12-06): sentences use the polite form ("Hesabınız yok mu?", "Lütfen tekrar deneyin."). Button and menu labels stay short commands, as Turkish services do ("Giriş yap", "Kaydet", "Tekrar dene"). The API's emails already use siz.
2. Lists are lists, tables are tables. No grids of identical cards.
3. One column forms.
4. One main action per screen.
5. Statuses and course types are words, never colour alone; no colour per category.
6. Only deleting asks “are you sure”.
7. Loading lists show grey placeholder rows; buttons show what they are doing.
8. Search filters are kept in the address, so back and shared links work.
9. Photos are the only colour besides cobalt. No illustrations or stock photos of children.
10. Icons only where a word alone is slow (map, phone, save), from **our own small outline set** drawn as inline SVG in `AppIcon` (24 box, `currentColor`, 1.75 stroke, no icon library, no new dependency). Decorative by default; give `label` when an icon stands alone.
11. Accessibility: visible focus, everything works with the keyboard, contrast as above, larger text settings must not break layouts.
12. **Two sides, decided by the account type** (decided 2026-12-06, API doc 01 option A). The words follow the side: a user *applies* ("Başvurularım"), a provider *receives* ("Başvurular").

| | User (Kullanıcı) | Provider account (Kurum hesabı) |
|---|---|---|
| After sign-in | home page | `/panel` |
| Web header | Kurs ara, Kurslarım, Başvurularım, Mesajlar | Kurs ara, **Kurum paneli** |
| Web account menu | Profilim, Kaydettiklerim, Çıkış yap | Profilim, Çıkış yap |
| Web wordmark | kursbul | kursbul + **Kurumlar / için** on two lines (one lockup); goes to the main page |
| Web panel | – | the same site header on top; the panel menu on the left below it |
| Mobile tab bar | Keşfet (search), Kurslarım, Başvurularım, Mesajlar, Profilim | Özet, Kurslar, Başvurular, Mesajlar, Kurum |

**The provider panel (Kurum paneli)** (decided 2026-12-06). Everything the provider adds, edits or deletes is inside the panel. Outside it there are only **Kurs ara** (look at other courses like anyone) and **Profilim** (the person's own account, not the provider's); on the web they stay in the site header, which is the same on every page, panel included.

| Menu | Route | What you do there |
|---|---|---|
| Genel bakış | `/panel` | what is new today |
| Kurslar | `/panel/courses` | add, edit and delete courses; one course has tabs across the top: Bilgiler, Program ve ücret, Başvurular, Üyeler (students, join code, pending joins), Yoklama (attendance, Excel export; [docs/tabs/panel-attendance.md](docs/tabs/panel-attendance.md)), Aidat (dues records, bulk, Excel export; [docs/tabs/panel-dues.md](docs/tabs/panel-dues.md)), Kurs alanı |
| Öğrenciler | `/panel/students` | the people of the kurum: search and filter, add by hand, one student with its courses, personal price and aidat history ([docs/tabs/panel-students.md](docs/tabs/panel-students.md)) |
| Aidat | `/panel/dues` | totals of the aidat records, the paid courses (each opens the course's Aidat tab) and the Excel file for all courses; no charts ([docs/tabs/panel-dues.md](docs/tabs/panel-dues.md)) |
| Malzeme | `/panel/equipment` | the equipment the kurum owns (counts, not pieces): add, raise, correct, give to students, take back, overdue, upload from Excel ([docs/tabs/panel-equipment.md](docs/tabs/panel-equipment.md)) |
| Başvurular | `/panel/applications` | all applications to all courses, with filters; accept or decline |
| Mesajlar | `/panel/messages` | conversations with parents and students |
| İstatistikler | `/panel/stats` | views and application numbers |
| **Kurum** | `/panel/provider` | the provider itself, five pages shown under it while one is open: |
| ↳ Bilgiler | `/panel/provider` | name, logo, about, contact |
| ↳ Konumlar | `/panel/provider/locations` | add or remove addresses |
| ↳ Ekip | `/panel/provider/team` | invite or remove managers (doc 15) |
| ↳ Üyelik | `/panel/provider/membership` | Başlangıç or Profesyonel plan |
| ↳ Ayarlar | `/panel/provider/settings` | deactivate or delete the provider |

On the phone the Kurum tab opens a list of its pages, with İstatistikler added to that list so the bar keeps five tabs. Staff who are not the owner see the Kurum pages read-only. The old addresses (`/panel/locations` and so on) redirect to the new ones.

User-side pages (`meta.userOnly`) send a manager to the panel. Each side has its own page with every tab and the panel's design plan: [docs/sides/user.md](docs/sides/user.md), [docs/sides/provider.md](docs/sides/provider.md); each tab has its own page in [docs/tabs/](docs/tabs/). Admins get a third side, `/admin` ([docs/admin-panel.md](docs/admin-panel.md)).

## 7. Left out on purpose

Gradients, violet, neon on dark, cream with rust, pill badges, a colour per course type, rounded cards with soft shadows everywhere, all-capital labels, emoji, stock photos, and the fonts design generators pick by default (Inter, Plus Jakarta Sans, Bricolage Grotesque).

## 8. Shared parts (code)

Built in UI step 1. Use these instead of writing new ones; look at all of them on `/design` (development builds only, not in production).

| Part | File |
|---|---|
| Public frame (content, footer) | `src/layouts/PublicLayout.vue` |
| Site header (wordmark, links, language, account menu), shared by the public frame and the panel | `src/components/SiteHeader.vue` |
| Provider panel frame (left menu) | `src/layouts/PanelLayout.vue` |
| Sign-in card frame | `src/layouts/AuthLayout.vue` |
| Field with label, hint, error | `src/components/ui/FormField.vue` |
| Message (replaces toasts) | `src/components/ui/PageMessage.vue` |
| Status word + icon | `src/components/ui/StatusText.vue` |
| Delete dialog | `src/components/ui/ConfirmDialog.vue` |
| Empty state, error state with "Tekrar dene" | `src/components/ui/EmptyState.vue`, `ErrorState.vue` |
| Tabs, paging, current link | `src/components/ui/TabNav.vue`, `PagerNav.vue`, `NavLink.vue` |
| Loading rows | `src/components/ui/SkeletonRows.vue` |
| Icons | `src/components/ui/AppIcon.vue` |
| Language switch (TR / EN) | `src/components/LanguageSwitch.vue` |

Buttons are CSS classes in `main.css`: `.btn` (primary), `.secondary`, `.danger`, `.quiet`, `.small`, `.block` (full width; a button is not full width by default), `.btn-row` for a row of buttons.
