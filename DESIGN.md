# Kursbul design

Decided by the owner on 2026-12-06; colours, type, shape and parts redone on 2026-12-09 (**Grafit + Figtree**, chosen from a preview of Kurs ara and Aidat). Read this before building or changing a screen. The values live in [`src/styles/tokens.css`](src/styles/tokens.css) and the shared parts in [`src/styles/main.css`](src/styles/main.css); never write a colour, size, weight, space or width into a component (a test, `src/styles/tokens.test.ts`, fails on any hex, px or rem value in a component's style, on a third breakpoint and on an undefined token). The iOS and Android apps use the same values.

The first proposal page (2026-12-06, superseded for colours and type): https://claude.ai/artifact/6G8PdoueVcjsZhqdxQi6x4 (private to the owner).

## 1. Who uses it and what for

- **Parents and adult students** search for courses, save them and apply, mostly **on phones**.
- **Course providers** (clubs, schools, municipalities, individual teachers) publish courses and handle applications, mostly **on computers**.

Both sides must work on both. The site is a calm tool, Turkish first: flowing, high contrast, few words; the colour comes from course photos, not from decoration.

## 2. Colours

**Grafit** (decided by the owner on 2026-12-09, replacing the 2026-12-06 cobalt-on-white set): neutral charcoal and one blue, for actions, links and the selected item. Dark follows the device setting; light is the same system on pale grey. Contrast checked: text 4.5:1 or more on its background in both themes, checkbox outlines 3:1.

| Token | Use | Light | Dark (Grafit) |
|---|---|---|---|
| `--bg` | page background | `#F4F5F7` | `#0E0F12` |
| `--surface` | panels, cards, filter box, table frame | `#FFFFFF` | `#17191E` |
| `--raised` | popovers, menus, dialogs (with `--shadow-pop`) | `#FFFFFF` | `#1F2228` |
| `--sunk` | hovered rows, segmented control track, a quiet block inside a panel | `#F5F6F8` | `#1B1D22` |
| `--field` / `--field-hover` | inputs, selects, chips (kept apart from `--sunk` so a field stays visible on a quiet block) | `#EBEEF2` / `#E2E6EB` | `#272B33` / `#30343D` |
| `--ink` | text | `#111317` | `#F2F3F5` |
| `--muted` | secondary text | `#4B5260` | `#ADB2BC` |
| `--faint` | placeholders, table headers, small icons | `#626977` | `#8B919B` |
| `--primary` / `--primary-hover` | actions, links, selected | `#2456C9` / `#1D47A8` | `#6C9BFF` / `#8DB2FF` |
| `--on-primary` | text on a filled button or selected chip | `#FFFFFF` | `#0E0F12` |
| `--primary-soft` / `--primary-text` | secondary button, current menu item, info message / its text | blue 9% / `#1F4BB3` | blue 13% / `#93B5FF` |
| `--success`, `--warning`, `--error` (+ `-soft`) | statuses and messages | `#157347`, `#8A5A00`, `#B42323` | `#4ADE9A`, `#F5B84A`, `#FF8A8A` |
| `--neutral-soft` | grey status pill | grey 10% | grey 12% |
| `--line` | only the hairline above the footer; never between rows | `#E5E7EB` | `#23262D` |
| `--primary-soft-hover`, `--success-soft-hover`, `--error-soft-hover` | hover of the soft buttons | tints | tints |

The Apple sign-in button keeps Apple's own black / white.

## 3. Type

- **Figtree** (SIL Open Font License; decided 2026-12-09, replacing Alegreya Sans): clean and friendly, not decorative. Every Turkish letter. Base size **15px** (the owner's review of 2026-12-10: 16px felt too big; everything scales from `--fs-base`).
- **Self-hosted** (the CSP allows only our own fonts) from `@fontsource-variable/figtree` (pinned 5.3.1, no dependencies, no OSV advisories on 2026-12-09), imported in `src/main.ts`: the variable font, latin and latin-ext, normal style. Licence at `/licenses/figtree-OFL.txt`.
- Sizes (rem of the 15px base, all tokens): landing title `--fs-display` 1.875rem (Kurs ara and the course title), page title `--fs-title` 1.5rem (weight `--fw-title` 750, tracking −0.02em), section `--fs-section` 1.125rem, list item `--fs-item` 1.0625rem, text and buttons `--fs-text` 1rem, small `--fs-small` **0.9667rem = 14.5px** (notes, captions, facts, table headers, pills, field errors; raised from 13px on 2026-12-18 for readability), tag `--fs-tag` 0.85rem (12.75px, the two-line tag by the wordmark and badges; nothing is smaller), course price `--fs-price`. Weights are tokens too: `--fw-regular` 400, `--fw-label` 600 (labels, buttons, chips, pills), `--fw-strong` 700, `--fw-title` 750, `--fw-brand` 800 (wordmark, big price); no other weight is written in a component. On touch screens (`pointer: coarse`) inputs stay at 16px or more (`--fs-field`), or iPhones zoom in. Numbers are tabular.
- Sentence case everywhere; no all-capital labels. `lang="tr"` so İ / ı are right.

## 4. Spacing, shape, layout

- Spacing steps 2 (`--s0`, hairline gaps only), 4, 7, 11, 14, 22, 30, 44px (`--s1` … `--s7`; the old 4 / 8 / 12 / 16 / 24 / 32 / 48 scaled by 15/16 on 2026-12-10). **Corners: 8px** fields, buttons, menu items and table rows (`--radius`), **12px** cards, panels, messages and dialogs (`--radius-card`); the old 7px / 11px are gone.
- **Vertical rhythm** (owner, 2026-12-18; tokens in `tokens.css`): `--gap-section` (`--s6`) between the page header and the content, between sections, cards and the next heading, also after a pager; `--gap-block` (`--s4`) between the parts of one section (a filter row, the table or list, notes, the pager above its list); `--gap-head` (`--s2`) from a heading to what it introduces. The pager has space only above it; the thing after it brings its own section gap, so the space after a pager is never doubled. Panel pages (Aidat, Öğrenciler, Ekip, Üyelik) use only these three.
- **Page headers** (`PageHeader`, and the own header rows of the course and student pages): the title and its actions sit on one line, **vertically centred** against each other (not bottom-aligned); the actions are at the right.
- **Excel'e aktar** (owner, 2026-12-18): one place everywhere: a secondary Excel button (`.btn.excel` with the download icon) **in the header row of the page or section, at the right, before the other action** (Öğrenciler: before "Öğrenci ekle"; Aidat: in the page header; the Yoklama and Aidat tabs of a course: in the tab's heading row). It opens the export form right under the header and notices. Never under the list or the pager.
- **Panel content is as wide as the panel column**: a page does not cap its cards, tables or lists below the column (a paragraph is capped at `--w-text` by `main p`; a card made of one paragraph resets that with `max-width: none`). Forms keep `--w-form`.
- **A section title sits above its coloured box, never inside it** (decided by the owner on 2026-12-10, whole app: user, kurum and admin side). The pattern is `<section aria-labelledby="x"><h2 id="x">Title</h2><div class="surface">…</div></section>`: the title on the page background, then the `.surface` (or the page's own tinted box). One rule in `main.css` (`h2 / h3` directly before a `.surface`) gives the title the same small gap to its box everywhere. A filter box, a form, a notice with a title all follow it; a surface does not start with a heading. A heading that belongs to a row of actions (a title with buttons beside it) sits above the box with the buttons.
- **Group with space and surfaces, not lines.** No divider lines between rows or sections, no outlined boxes, no outlined buttons. Related things sit together on one `--surface` panel; panels are separated by space. A border appears only on a focused field (blue) or an invalid one (red).
- **Corners by what the thing is:** 8px fields, buttons, menu items, table rows (`--radius`); 12px panels, cards, messages, dialogs (`--radius-card`); fully round chips, status pills, avatars (`--radius-pill`). Shadows only on popovers, menus and dialogs.
- **Fields are as wide as what they hold**, never wider than their column: age / count `--w-field-num`, price and time `--w-field-money` / `--w-field-time`, a date `--w-field-date`, a date range `--w-field-range`, a short select `--w-field-short`, a name or email `--w-field` (the default), the main search `--w-field-search`. Text areas fill the column. Short related fields sit side by side (`.pair` for from – to, `.field-row` for a row of fields).
- **Labels:** one label per field, directly above it. A group of fields has one group label, not a label plus a second heading.
- Widths (all tokens): a **1200px frame** `--w-site` shared by header, page and footer; the panel content column `--w-panel` (1080px, beside the `--w-menu` side menu); a paragraph `--w-text` (680px); a form `--w-form` (560px, the apply form `--w-apply` 760px); the sign-in card `--w-auth` (448px); the decision card and side columns `--w-aside` (21rem); the search filter column `--w-filters` (20rem); a fact label `--w-label` (10rem). **One button size:** buttons and fields are `--btn-h` / `--field-h` = `--target` = **40px with a mouse, 44px on touch** (`pointer: coarse`); chips `--chip-h` 36px (40px on touch). The panel never caps a table or a list below its column.
- Header: wordmark left, links grouped on the right, then the notification bell (small round unread badge, outside the folded menu on phones) and, to its right, the account button (a round initials avatar and "Hesap", no border), with only a small gap between the bell and "Hesap" (swapped 2026-12-12). **The TR / EN switch is not in the header any more** (owner, 2026-12-12): it is in the footer of the public pages and of the sign-in pages, and in the Hesap menu where a layout has no footer (the provider panel and the admin panel). Signed out, the right side is light: "Giriş yap" as a plain text link (`.btn.quiet`) and "Kayıt ol" as one filled button (`.btn`). The footer has only a 1px line above it, no coloured band. **Sign-in pages** (`AuthLayout`) start with a big two-colour wordmark and one sentence on what Kursbul is, then the card.
- **Public site:** phones first; Kurs ara has the filters in a left panel (`--w-filters`) and the results on the right; on phones the filters open from a button.
- **Provider panel:** a **left side menu**: the kurum's **logo (40px, 8px corners; initials in a tinted square when there is none) beside its name**, the role in small text under the name, then the menu items (current one on a soft blue background), with counts as small round badges. It becomes one sideways-scrolling row at the top on narrow screens.
- **Course lists:** each course on its own surface (courses have no photo or logo; kurums get a logo and photos later), title, provider, then place and distance, days and times, age and format as a line of small facts with icons; status pill bottom left, price bottom right (old price struck through when discounted).

## 5. Parts that repeat

- **One button size everywhere** (owner, 2026-12-18, replacing the 32px size of the same day): every `.btn` is `--btn-h` high (40px; 44px on touch), padding `--pad-btn`, text `--fs-text` weight `--fw-label`. There are **no `.small` or `.big` variants**; a page never overrides a button's height, padding or size (no `:deep(.btn)` height rules). An **icon-only button is square at the same height** (`.btn.icon`, width `--btn-h`: the heart on the course card). The official Google and Apple sign-in buttons are the same height; the Apple button's own colours are tokens (`--apple-*`). A button with an icon puts the icon before the text (`gap` `--s2`).
- **Buttons:** one **filled** primary per screen (Ara, Kaydet, Ödeme kaydet, Başvur); **Ara is the filled primary on every search form** (Kurs ara, Öğrenciler, Aidat, Malzeme, Yoklama, the admin lists); **secondary** is a soft blue tint with no border (Göster, İndir, Daha fazla filtre); **quiet** is blue text for small actions (Temizle, Vazgeç, Konumumu kullan); deleting is a soft red button; **"Kabul et" on an application is green** (`.btn.go`). **Şikayet et is a soft red button with a red flag icon and the words** (`.btn.flag`, `ReportLink`, owner 2026-12-18; it replaced the icon-only flag); in a chat message the flag stays a bare `--error` icon. **"Mesaj gönder" is the soft green contact button** (`.btn.contact`, a named exception) and sits **beside Şikayet et in one row of equal buttons** (`.btn-row.fill`); "Başvur" has the clipboard `apply` icon. Hover colours are tokens (`--primary-soft-hover`, `--success-soft-hover`, `--error-soft-hover`), no brightness filters except on the two filled green / red buttons. The confirm button inside the delete dialog is filled red (`--on-primary` text). While working the button says so ("Gönderiliyor…").
- **Fields:** filled background, no border; label above, "(isteğe bağlı)" on optional ones, hint or error under the field. An error has a little space above it and is `--fs-small`; fields in a row (`.field-row`) line up at the top, so an error under one never moves its neighbour. Errors say how to fix it. Helper text only where people would otherwise make a mistake.
- **Long chip groups** (İlgi alanları) show the first 10 chips and a "+ Daha fazla" chip; ticked ones always show, a search shows every match. Two segmented controls never sit side by side: a second switch (Yaklaşan / Geçmiş) is a row of filter chips.
- **Choices:** several allowed → **chips** (`.chip` with `aria-pressed` or a hidden checkbox); one of a few → chips or a segmented control (`.seg`); many → a select. Radio lists only in forms where each choice needs a sentence.
- **On/off statements in a form** ("Ücretsiz deneme dersi var", "Sağlık raporu gerekir", "Ekipman kurum tarafından verilir") are **tick boxes with their text** (`.check` rows in a `.checks` column), not chips: chips are for picking values (filters, branches, types). Decided by the owner 2026-12-09.
- **Dates and times:** our own pickers, not the browser's: a date opens a Turkish month calendar (Pt … Pz, week starts Monday), a date range adds quick picks (Bu ay, Geçen ay, Bu yıl), a time opens a short list of half-hour times. Birth dates keep the day / month / year selects.
- **Messages:** a soft tinted block with no outline (info blue, success green, error red, warning amber). **No toasts:** nothing floats. A message sits at the top of the content area and is announced to screen readers. It has a **× close button** (`aria-label` "Mesajı kapat"). **Success and info messages go away by themselves after about 5 seconds** (`PageMessage`, no fade with reduced motion); **errors and warnings stay** until they are closed or the problem is fixed. A standing note that is not the answer to an action (an archived course, a plan limit) is `sticky` and stays. Legal or KVKK notes before an export are a short amber notice with the tick box inside it.
- **Statuses:** a tinted **pill** with a word, never with a dot in it (2026-12-26) (`.pill.ok` / `.warn` / `.bad` / neutral / `.info`); colour only helps. The colour follows the meaning (decided 2026-12-10), in `StatusText`: **green** accepted, paid, active; **red** every negative end (Kabul edilmedi, Reddedildi, Geri çekildi, Ayrıldı, Kurstan çıkarıldı, İptal edildi, Kurs kaldırıldı) and overdue; **amber** waiting for the tryout (Seçme bekleniyor); **grey** sent, waiting, in review (Gönderildi, Beklemede, İnceleniyor). Blue (`.info`) is for "new" and badges. Same tokens in light and dark (`--success`, `--error`, `--warning`, `--neutral-soft`).
- **Tables:** on a surface (`.table-frame`), the header a soft tinted band (`--primary-soft`, `--ink`; owner 2026-12-27: it must be clear which line is the header), **no header line and no row lines** (the review of 2026-12-18 removed the last ones), the row under the pointer gets `--sunk`; amounts right-aligned. **On phones the same rows become small cards** (`v-stack` on the `<table>`, see "Table / list" below), never a sideways scroll.
- **Delete confirmation:** one dialog that names the item and what goes with it, "Bu işlem geri alınamaz."
- **Empty states:** one short sentence and the one next step as a button.
- **Page intros:** one sentence at most, or none. Tabs with a blue underline; **pages** (`PagerNav`: arrows < and > around the numbers, always shown: one page reads "< 1 >" with both arrows disabled; a local mode with `v-model:page` for lists inside a page; the pager is centred under its list), not endless scrolling.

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
9. Photos are the only colour besides the one blue and the status colours. No illustrations or stock photos of children.
10. Icons only where a word alone is slow (map, phone, save), from **our own small outline set** drawn as inline SVG in `AppIcon` (24 box, `currentColor`, 1.75 stroke, no icon library, no new dependency). Decorative by default; give `label` when an icon stands alone.
11. Accessibility: visible focus, everything works with the keyboard, contrast as above, larger text settings must not break layouts.
12. **Two sides, decided by the account type** (decided 2026-12-06, API doc 01 option A). The words follow the side: a user *applies* ("Başvurularım"), a provider *receives* ("Başvurular").

| | User (Kullanıcı) | Provider account (Kurum hesabı) |
|---|---|---|
| After sign-in | home page | `/panel` |
| Web header | Kurs ara, Kurslarım, Başvurularım, Mesajlar; the bell (`/notifications`) | Kurs ara, **Kurum paneli**; the bell (`/panel/notifications`) |
| Web account menu | Profilim, Kaydettiklerim, Yönetim paneli (admins only), Çıkış yap | Profilim, Yönetim paneli (admins only), Çıkış yap |
| Web wordmark | kursbul | kursbul + **Kurumlar / için** on two lines (one lockup); goes to the main page |
| Web panel | – | the same site header on top; the panel menu on the left below it |
| Mobile tab bar (2026-12-13) | Ara (search), Kurslarım, Başvurularım, Mesajlar, Profil; Bildirimler from a bell | Kurs ara, Kurum paneli, Bildirimler, Profil |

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

On the phone the Kurum paneli tab opens on Genel bakış with the list of all panel pages in this menu order (Kurum with its five pages included); see [docs/sides/provider.md](docs/sides/provider.md) section 7. Staff edit Bilgiler and Konumlar; Ekip shows them a short note, Üyelik is read-only for everyone and Ayarlar is hidden from them. The old addresses (`/panel/locations` and so on) redirect to the new ones.

User-side pages (`meta.userOnly`) send a manager to the panel. Each side has its own page with every tab and the panel's design plan: [docs/sides/user.md](docs/sides/user.md), [docs/sides/provider.md](docs/sides/provider.md); each tab has its own page in [docs/tabs/](docs/tabs/). Admins get a third side, `/admin` ([docs/admin-panel.md](docs/admin-panel.md)).

## 7. Left out on purpose

Divider lines, outlined boxes and outlined buttons, square corners, the browser's own date and time pickers, long helper texts, gradients, violet, neon on dark, cream with rust, a colour per course type, soft shadows on cards, all-capital labels, emoji, stock photos, and the fonts design generators pick by default (Inter, Plus Jakarta Sans, Bricolage Grotesque, Geist).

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
| Icons (incl. `send` paper plane, `flag`) | `src/components/ui/AppIcon.vue` |
| A kurum's logo as a small rounded square (`--size-logo-s`); initials in a tinted square without one; used in Mesajlar (list and thread header) | `src/components/ui/ProviderLogo.vue` |
| A question after a button (the current password, or a mailed code): a `ConfirmDialog` with one field, empty each time, focused, Enter confirms | `src/components/account/ReauthDialog.vue` |
| Language switch (TR / EN): footer of public and sign-in pages, for signed-out visitors only; a signed-in person uses Profilim > Görünüm (language and theme) | `src/components/LanguageSwitch.vue`, `src/components/account/AppearanceSection.vue`, `src/theme.ts` |
| **Filter toggle**: the one funnel icon button that opens the filters on a phone (outline with no filter set, filled with one), and **Filter fold**, the fields behind it (two per row when open; always shown from 600px) | `src/components/ui/FilterToggle.vue`, `FilterFold.vue` |
| A sheet that the phone's back button closes (one history entry while open) | `src/composables/useBackToClose.ts` |
| Switch (on / off, `role="switch"`) | `src/components/ui/SwitchField.vue` |
| Filter group (closed line with the current choice, a `<details>`) | `src/components/ui/FilterGroup.vue` |
| Select filters as groups (`FilterSelect`, `FilterFields`, data and helpers in `filterFields.ts`), "Daha fazla filtre" (`MoreFilters`), chips (`ActiveChips`) | `src/components/ui/` |
| Table to cards on phones (`v-stack` directive; `ul.rows` lists do it in CSS) | `src/components/ui/stack.ts`, `src/styles/main.css` |
| Admin panel frame (left menu on wide screens, a "Menü" button on phones, "Admin" label by the wordmark) | `src/layouts/AdminLayout.vue` |
| **Data table** for the admin lists: a header, one row per item, the first column a link (`firstTo`), empty values "–", cells replaced with a `cell-<key>` slot; on a `.table-frame`, no lines. Never an email, phone or birth date column | `src/components/admin/DataTable.vue` |
| Note field of an admin action (500 characters, "kişisel veri yazmayın", counter) and the confirm step that holds it (nothing is sent before confirming, a note over 500 is refused) | `src/components/admin/NoteField.vue`, `AdminActionDialog.vue` |

Buttons are CSS classes in `main.css`: `.btn` (filled primary), `.secondary` (soft tint), `.danger` (soft red; `.danger.strong` filled, in the delete dialog only), `.flag` (Şikayet et), `.contact`, `.quiet` (text), `.icon` (square), `.block` (full width; a button is not full width by default), `.btn-row` for a row of buttons (`.fill`: equal width). Also in `main.css`: `.surface` / `.card` (the one card) and `.inset`, `.chips` + `.chip` (+ `.removable`), `.fgroup`, `.seg`, `.pill`, `.pair`, `.field-row`, `.facts`, `table.rows` / `table.data` in a `.table-frame`, `.alert`, `.count-badge`.

## 9. Tokens (the whole list; values in `src/styles/tokens.css`)

Components use these names and nothing else. Exceptions: `0`, a `1px` hairline, percentages, `em` that follows the text, and the two data-URL / MapLibre strings noted in code.

- **Colours:** `--bg --surface --raised --sunk --field --field-hover --ink --muted --faint --line --control --primary --primary-hover --on-primary --primary-text --primary-soft --primary-soft-hover --error --error-soft --error-soft-hover --success --success-soft --success-soft-hover --warning --warning-soft --neutral-soft --excel --excel-text --excel-soft --excel-soft-hover --focus --backdrop --apple-bg --apple-bg-hover --apple-ink --apple-line --apple-line-hover`
- **Type:** `--font --fs-base --fs-display --fs-price --fs-title --fs-section --fs-item --fs-text --fs-field --fs-small --fs-tag --fw-regular --fw-label --fw-strong --fw-title --fw-brand --lh --lh-heading --lh-text --tracking-title --tracking-brand --tracking-code`
- **Space:** `--s0 --s1 --s2 --s3 --s4 --s5 --s6 --s7`; rhythm `--gap-section --gap-block --gap-head`
- **Shape and card:** `--radius --radius-card --radius-pill --card-bg --card-pad --card-radius --inset-bg --inset-pad --shadow-pop --shadow-dialog --shadow-bar`
- **Phones:** `--pad-chip --fs-chip --gap-chips --gap-page-head --gap-sec-head --h-pane-open` (tokens.css sets them for each size; a component only reads them)
- **Controls:** `--target --btn-h --field-h --chip-h --pad-btn --pad-field --size-check --size-dot --size-dot-s --size-count --size-avatar --size-day --size-logo --size-logo-s --icon --icon-l --bar --tab-line --ring --ring-offset`
- **Heights:** `--h-track --h-track-l --h-skeleton --h-skeleton-l --h-map --h-map-l --h-pane --h-pane-min --h-composer --h-list --h-textarea`
- **Widths:** `--w-site --w-panel --w-text --w-form --w-apply --w-auth --w-aside --w-meta --w-filters --w-chat-list --w-menu --w-dialog --w-bubble --w-calendar --w-label --w-label-s --w-day --w-col --w-col-s --w-table-min --w-bar-label --w-bar-value --w-popup --w-chip-day --w-field-num --w-field-money --w-field-time --w-field-date --w-field-range --w-field-short --w-field --w-field-search --w-unit --w-thumb --w-dropdown`
- **Breakpoints** (CSS cannot read a custom property in `@media`, so there are exactly two literal values, also `BREAKPOINT_WIDE` in `src/constants.ts`): **phone** `max-width: 599px`, **wide** `min-width: 960px` (below it: `max-width: 959px`). They replaced 479, 599, 699, 799, 899, 900, 959, 960 and 36rem (2026-12-18). The panel and admin side menus fold into a row below wide.

## 10. Patterns: one pattern per kind of element, used the same on every page

Decided by the owner on 2026-12-18 after the course page, Kurs ara and Öğrenciler mockups: each change made for those pages is a pattern, applied wherever the same kind of thing appears. Change the pattern, not one page.

- **Pattern: Card** (`.surface`, `.inset`; `--card-bg --card-pad --card-radius`, `--inset-*`) — one background, one radius, one padding (smaller on phones), no border or shadow. Used on: every page. A quiet box inside a card is `.inset`.
- **Pattern: Button** (`.btn` and its tints, one size) — see section 5. Used on: every page.
- **Pattern: Page header** (`PageHeader`: title and one optional lead line on the left, actions at the right, centred on one line) — used on: every panel page, the account and admin pages; the public course and kurum pages put their title and meta first and their actions in the Decision card.
- **Pattern: Decision card** (`.decide.surface`, sticky in the right column from 960px, first on phones) — what the visitor needs to act: on the course page the price with the heart (a square icon button on the same row), days and time, place, who, **Başvur** (full width), **Mesaj gönder + Şikayet et** side by side, the kurum's contact; on phones a bottom bar holds the price and Başvur. On the kurum page the card holds Mesaj gönder + Şikayet et and the contact details. Used on: course page (`CourseView`), kurum page (`ProviderView`). The owner may still ask for revisions of the course page; the card is one block in the template and one set of rules.
- **Pattern: Facts** (`.facts`, `.facts.grid`, `.facts.flat`) — a label and its value; one shared style, no page-owned copy. Used on: course page (grid), kurum page, applications, student, aidat record, equipment return, join requests.
- **Pattern: Filter group** (`FilterGroup` / `.fgroup`, a native `<details>`) — a closed line with the name at the left and the current choice at the right ("Spor, Müzik" or "Fark etmez"); opens in place; space between groups, no box around them. Used on: Kurs ara (the whole filter panel and Konum), Öğrenciler (Kurs, Kaynak behind "Daha fazla filtre"). The lists with a table use List tools instead.
- **Pattern: Active filter** (`.chip.removable`, a chip with ✕ that removes one filter) — `ActiveChips` (a list of `{key, label}`; "Filtreleri temizle" at the end; nothing when none is set). Used on: Kurs ara (`ActiveFilters`).
- **Pattern: List tools** (`ListTools` with `SortSelect` and `ListSearch`; owner 2026-12-27: every table has the same top) — line 1: the filters as selects at the left, **Sırala** at the right with its icon, all on one line (they narrow, down to `--w-label` each, before the line wraps); line 2, only while something is set: **Filtreleri temizle**; then the search over the full width; then the table; then the centred pager. Everything works at once (no Göster, Filtrele or Ara step), no chips as filters, no chips that repeat the selects, no counts in a select. A select has no visible label: its first option says what it is ("Tür: tümü"), yes/no options say it too ("Yayında: Evet"). Which list is shown (Aidat, Malzeme, Branşlar) is the first select. **A list without any record has no tools at all** (no filter, search, sort or date), only the "… yok" text (owner 2026-12-27); when a filter or the search finds nothing they stay, and a list that opens with a filter on (Öğrenciler: Aktif, Verilenler: Verilen) keeps them while another status has rows. A select that chooses the list itself always stays. **The period of a course's Aidat** (owner 2026-12-28) is in the same line, after the first filter: "Başlangıç: Aralık 2026", "Bitiş: Ocak 2027", or "Ders: 14 Aralık 2026"; it is always set, so it does not count as a filter and is not cleared. **A list of cards with an add button** (Duyurular, Etkinlikler; owner 2026-12-28): the title alone, then one row with the filter at the left and the button at the right, as wide as its words. On phones the first line folds behind the funnel. Mesajlar has only Sırala, at the left. **Sort names say "field: direction"** (owner 2026-12-27, the same on web, Android and iOS): text A–Z / Z–A, numbers artan / azalan, dates en yeni / en eski ("Ücret: artan", "Ödeme tarihi: en yeni"); "Ad" is the name of the thing listed, another name is called by its field ("Öğrenci: A–Z"); a list's main date is just "En yeni" / "En eski". Used on: Kurslar, Öğrenciler, Aidat, Malzeme, Başvurular, Yoklama (course and student), a course's Aidat and Üyeler, İstatistikler and every admin list. Not used on Bildirimler, Başvurularım and Kurs ara, which are no tables.
- **Pattern: Table / list** (`table.rows` in `.table-frame` with `v-stack`: no lines, rows become cards on phones; the first cell is the card title) — used on: Öğrenciler, Kurslar (panel), Başvurular (panel), Aidat (3 tables), Malzeme (5 tables), İstatistikler (3 tables), every admin list (`DataTable`). **Lists of rows** (`<ul class="rows">`, no table) follow the same pattern from `main.css`: no lines, hover `--sunk`, cards on phones; `class="plain"` opts out (editors, the chat list, the map list, the Yoklama roster). Used on: Oturumlar, Girişler, Engellenenler, Başvurularım, Kurslarım, Bildirimler, Öğrenci (Yoklama, Aidat, Malzeme), Kurs Aidat sekmesi, Konumlar, Hizmet bölgeleri.
- **Pattern: Result row** (`CourseRow`: the whole row is the link, facts under the name, price in its own right column, heart top right) — used on: Kurs ara, Kaydettiklerim, the kurum page's course list.
- **Pattern: Filter / tab chips** (`.chip`, `.seg`) — used on: filters, Yaklaşan / Geçmiş, panel status filters.
- **Pattern: Filter toggle** (`FilterToggle` + `FilterFold`) — on a phone every page that has filters shows ONE funnel icon button (accessible name "Filtreler", `aria-expanded`); the funnel is an outline while every filter is at its default and filled in the primary colour when any differs (İstatistikler: Son 30 gün and Tüm kurslar are the defaults; Başvurular: the Yeni view and its own sort). It sits next to the search field and Ara, or on the title row where there is no search. Tapping opens the dropdown filters two per row; a segmented switch like Öğrenciler's Durum and the active-filter chips stay visible. From 600px the fields are always shown and the button is hidden. Kurs ara uses the same button for its sheet (below 960px). Used on: Kurs ara, Öğrenciler, Başvurular, Aidat (totals and status), Yoklama (course and student), İstatistikler.
- **Pattern: Guided finder** (`CourseFinder`: a secondary button "Kurs bulmama yardım et" and a native `<dialog>`; one question per step with big `.opt` taps or chips, a `Geri` button, a progress count ("2 / 5") and a thin bar, "Fark etmez" on every question, results as compact `CourseRow`s inside the dialog, "Tüm sonuçları gör" and "Baştan başla" right under the last result (not pinned to the bottom), the close ✕ always at the far right, the branch question "Hangi spor branşı?" with the type in lower case (Turkish rules); no result offers one-tap widening chips; full-screen sheet on phones, Esc closes, focus moves to the question) — used on: the home page and Kurs ara (under the search bar). Only filters the search API has; the logic is in `src/search/finder.ts`.

## 11. Phones

The web adapts to phones even though native apps exist (owner, 2026-12-18). Two breakpoints only: phone ≤599px, and "below wide" ≤959px for the menus. Checked at 360, 390 and 768px; nothing scrolls sideways except a legal text's table and a tab row that is meant to.

| Pattern | What it does on a phone | Where (code) |
|---|---|---|
| Site header | wordmark, bell and one "Menü" button; links and account open as a list under it, on a raised shaded panel with the items at the right | `SiteHeader` |
| Panel menu | folded behind "Panel menüsü", opens as one list (Kurum pages indented under Kurum), closes after each page change; the kurum name block hugs the header and the title hugs the block | `PanelLayout` |
| Admin menu | the same, button "Yönetim menüsü" | `AdminLayout` |
| Kurs ara filters | one funnel button (outline / filled), filters in a full-screen sheet with ✕ at the top right; Esc and the phone's back button close it; list or map switch | `CoursesView`, `SearchFilterPanel`, `FilterToggle`, `useBackToClose` |
| Filters of the kurum panel | behind the same funnel button, two per row when open; a field and its apply button (date range + Göster, search + Ara) stay on one row (`.apply-row`) | `FilterToggle`, `FilterFold`, `main.css` |
| Chips | compact: less padding, `--fs-small` text, 36px tall, so short groups fit one row | `tokens.css` (`--pad-chip`, `--fs-chip`, `--chip-h`), `main.css` |
| Lists per page | 10 lines per page instead of 20, decided once when the app opens; Kurs ara stays within the API maximum | `src/pageSize.ts` |
| Appearance | Profilim > Görünüm: language and theme (Cihaz / Koyu / Açık); saved on this device, set on `<html data-theme>` before the first paint | `AppearanceSection`, `src/theme.ts`, `public/theme-init.js`, `tokens.css` |
| Course page | decision card first, price and Başvur in a fixed bottom bar (safe area under it) | `CourseView` |
| Tables, lists of rows | each row becomes a small card (`table.stack`, `ul.rows`): the first cell is the title without its label (name wraps, a second line in small text), a status pill at the right end of the title row, detail lines with a fixed label column and the value left-aligned after it, an actions cell without label whose buttons share the row in equal widths; nothing runs out of the card | `main.css`, `stack.ts` |
| Facts | label above value, one column | `main.css` `.facts` |
| Forms | one column; every field takes the whole row (`.field`, `.form-field`, `.field-row`) | `main.css` Phones block |
| Date, range and time pickers | open as a sheet at the foot of the screen, never off the right edge | `main.css` Phones block (`.picker-wrap > .pop`) |
| Dialogs | width `min(form, screen − 2 × s4)` | `ConfirmDialog` |
| Tab row | one row that scrolls sideways (touch and keyboard), the current tab scrolled into view, a fade at the edge that has more | `TabNav` |
| Footer | the three legal links on one row in small text; then ©, Kurumlar için and Destek on one row (the support address is only on the Destek page); the language switch only for signed-out visitors | `SiteFooter` |
| Messages | the list and the thread are two screens, with a back link; an open conversation drops the big page title; "Engelle" is compact at the right of the name row | `MessagesView`, `MessageThread` |
| Page header, section heading | less space under a page title and between a section heading and its card | `tokens.css` (`--gap-page-head`, `--gap-sec-head`) |
| Tap targets | 44px on touch screens: `--target`, `--chip-h`, segmented buttons; a link standing alone under a form is as tall as a button | `tokens.css`, `main.css` |
| Viewport | `viewport-fit=cover`; the page uses `100dvh`, so the browser's address bar does not cut it | `index.html`, `main.css` |

