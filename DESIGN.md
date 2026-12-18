# Kursbul design

Decided by the owner on 2026-12-06; colours, type, shape and parts redone on 2026-12-09 (**Grafit + Figtree**, chosen from a preview of Kurs ara and Aidat). Read this before building or changing a screen. The values live in [`src/styles/tokens.css`](src/styles/tokens.css) and the shared parts in [`src/styles/main.css`](src/styles/main.css); never write a colour or size into a component. The iOS and Android apps use the same values.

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
| `--line` | rare; avoid (see 4) | `#E5E7EB` | `#23262D` |

The Apple sign-in button keeps Apple's own black / white.

## 3. Type

- **Figtree** (SIL Open Font License; decided 2026-12-09, replacing Alegreya Sans): clean and friendly, not decorative. Every Turkish letter. Base size **15px** (the owner's review of 2026-12-10: 16px felt too big; everything scales from `--fs-base`).
- **Self-hosted** (the CSP allows only our own fonts) from `@fontsource-variable/figtree` (pinned 5.3.1, no dependencies, no OSV advisories on 2026-12-09), imported in `src/main.ts`: the variable font, latin and latin-ext, normal style. Licence at `/licenses/figtree-OFL.txt`.
- Sizes (rem of the 15px base): landing title 1.875rem (Kurs ara only), page title 1.5rem (weight 750, tracking −0.02em), section 1.125rem, list item 1.0625rem, text 1rem, small 0.875rem (notes, captions, table headers, field errors). Labels 600. On touch screens (`pointer: coarse`) inputs stay at 16px or more, or iPhones zoom in. Numbers are tabular.
- Sentence case everywhere; no all-capital labels. `lang="tr"` so İ / ı are right.

## 4. Spacing, shape, layout

- Spacing steps 4, 7, 11, 14, 22, 30, 44px (`--s1` … `--s7`; the old 4 / 8 / 12 / 16 / 24 / 32 / 48 scaled by 15/16 on 2026-12-10). Corners 7px fields and buttons, 11px panels.
- **Vertical rhythm** (owner, 2026-12-18; tokens in `tokens.css`): `--gap-section` (`--s6`) between the page header and the content, between sections, cards and the next heading, also after a pager; `--gap-block` (`--s4`) between the parts of one section (a filter row, the table or list, notes, the pager above its list); `--gap-head` (`--s2`) from a heading to what it introduces. The pager has space only above it; the thing after it brings its own section gap, so the space after a pager is never doubled. Panel pages (Aidat, Öğrenciler, Ekip, Üyelik) use only these three.
- **Page headers** (`PageHeader`, and the own header rows of the course and student pages): the title and its actions sit on one line, **vertically centred** against each other (not bottom-aligned); the actions are at the right.
- **Excel'e aktar** (owner, 2026-12-18): one place everywhere: a secondary Excel button (`.btn.excel` with the download icon) **in the header row of the page or section, at the right, before the other action** (Öğrenciler: before "Öğrenci ekle"; Aidat: in the page header; the Yoklama and Aidat tabs of a course: in the tab's heading row). It opens the export form right under the header and notices. Never under the list or the pager.
- **Panel content is as wide as the panel column**: a page does not cap its cards, tables or lists below the column (a paragraph is capped at `--w-text` by `main p`; a card made of one paragraph resets that with `max-width: none`). Forms keep `--w-form`.
- **A section title sits above its coloured box, never inside it** (decided by the owner on 2026-12-10, whole app: user, kurum and admin side). The pattern is `<section aria-labelledby="x"><h2 id="x">Title</h2><div class="surface">…</div></section>`: the title on the page background, then the `.surface` (or the page's own tinted box). One rule in `main.css` (`h2 / h3` directly before a `.surface`) gives the title the same small gap to its box everywhere. A filter box, a form, a notice with a title all follow it; a surface does not start with a heading. A heading that belongs to a row of actions (a title with buttons beside it) sits above the box with the buttons.
- **Group with space and surfaces, not lines.** No divider lines between rows or sections, no outlined boxes, no outlined buttons. Related things sit together on one `--surface` panel; panels are separated by space. A border appears only on a focused field (blue) or an invalid one (red).
- **Corners by what the thing is:** 8px fields, buttons, menu items, table rows (`--radius`); 12px panels, cards, messages, dialogs (`--radius-card`); fully round chips, status pills, avatars (`--radius-pill`). Shadows only on popovers, menus and dialogs.
- **Fields are as wide as what they hold**, never wider than their column: age / count `--w-field-num`, price and time `--w-field-money` / `--w-field-time`, a date `--w-field-date`, a date range `--w-field-range`, a short select `--w-field-short`, a name or email `--w-field` (the default), the main search `--w-field-search`. Text areas fill the column. Short related fields sit side by side (`.pair` for from – to, `.field-row` for a row of fields).
- **Labels:** one label per field, directly above it. A group of fields has one group label, not a label plus a second heading.
- Widths: a **1200px frame** (`--w-site`) shared by header, page and footer; the panel content is at most 1080px; forms 560px, paragraphs 680px, sign-in card 448px. Anything tappable is at least 44px tall on touch screens (chips 36px with an 8px gap); with a mouse, buttons and fields are 40px (chips 32px). `--target` and `--chip-h` switch on `pointer: coarse`.
- Header: wordmark left, links grouped on the right, then the notification bell (small round unread badge, outside the folded menu on phones) and, to its right, the account button (a round initials avatar and "Hesap", no border), with only a small gap between the bell and "Hesap" (swapped 2026-12-12). **The TR / EN switch is not in the header any more** (owner, 2026-12-12): it is in the footer of the public pages and of the sign-in pages, and in the Hesap menu where a layout has no footer (the provider panel and the admin panel). Signed out, the right side is light: "Giriş yap" as a plain text link (`.btn.quiet.small`) and "Kayıt ol" as one small filled button (`.btn.small`). The footer has only a 1px line above it, no coloured band. **Sign-in pages** (`AuthLayout`) start with a big two-colour wordmark and one sentence on what Kursbul is, then the card.
- **Public site:** phones first; Kurs ara has the filters in a left panel (`--w-filters`) and the results on the right; on phones the filters open from a button.
- **Provider panel:** a **left side menu**: the kurum's **logo (40px, 8px corners; initials in a tinted square when there is none) beside its name**, the role in small text under the name, then the menu items (current one on a soft blue background), with counts as small round badges. It becomes one sideways-scrolling row at the top on narrow screens.
- **Course lists:** each course on its own surface (courses have no photo or logo; kurums get a logo and photos later), title, provider, then place and distance, days and times, age and format as a line of small facts with icons; status pill bottom left, price bottom right (old price struck through when discounted).

## 5. Parts that repeat

- **One button size everywhere** (owner, 2026-12-18): every `.btn` has the thin height of the old "Kurs ekle" button (`--chip-h`, padding `--s1` `--s3`, `--fs-small`); `.small` is kept only as an alias and changes nothing. A page never overrides a button's height or padding (no `:deep(.btn)` height rules): Başvur, Mesaj gönder and Kurstan ayrıl are the same height as every other button. The official Google and Apple sign-in buttons keep their own sizes. A button with an icon puts the icon before the text (`gap` `--s2`).
- **Buttons:** one **filled** primary per screen (Ara, Kaydet, Ödeme kaydet); **secondary** is a soft blue tint with no border (Göster, İndir, Excel'e aktar); **quiet** is blue text for small actions (Temizle, Vazgeç, Konumumu kullan); deleting is a soft red button; **"Kabul et" on an application is green** (`.btn.go`: `--success` background, `--on-primary` text, readable in both themes). **Şikayet et is an icon-only red flag** (on course and kurum pages a `--error-soft` block as tall as the buttons beside it; inside chat messages a bare `--error` icon with no background or padding; no border, tooltip and `aria-label` "Şikayet et"). **contact button (soft green, a named exception):** "Başvur" has the clipboard `apply` icon and "Mesaj gönder" (`.btn.contact`: `--success-soft` background, `--success` text and icon) so a message to the kurum stands out from the blue actions, only that button; and the confirm button inside the delete dialog is filled red. While working the button says so ("Gönderiliyor…").
- **Fields:** filled background, no border; label above, "(isteğe bağlı)" on optional ones, hint or error under the field. An error has a little space above it and is `--fs-small`; fields in a row (`.field-row`) line up at the top, so an error under one never moves its neighbour. Errors say how to fix it. Helper text only where people would otherwise make a mistake.
- **Long chip groups** (İlgi alanları) show the first 10 chips and a "+ Daha fazla" chip; ticked ones always show, a search shows every match. Two segmented controls never sit side by side: a second switch (Yaklaşan / Geçmiş) is a row of filter chips.
- **Choices:** several allowed → **chips** (`.chip` with `aria-pressed` or a hidden checkbox); one of a few → chips or a segmented control (`.seg`); many → a select. Radio lists only in forms where each choice needs a sentence.
- **On/off statements in a form** ("Ücretsiz deneme dersi var", "Sağlık raporu gerekir", "Ekipman kurum tarafından verilir") are **tick boxes with their text** (`.check` rows in a `.checks` column), not chips: chips are for picking values (filters, branches, types). Decided by the owner 2026-12-09.
- **Dates and times:** our own pickers, not the browser's: a date opens a Turkish month calendar (Pt … Pz, week starts Monday), a date range adds quick picks (Bu ay, Geçen ay, Bu yıl), a time opens a short list of half-hour times. Birth dates keep the day / month / year selects.
- **Messages:** a soft tinted block with no outline (info blue, success green, error red, warning amber). **No toasts:** nothing floats. A message sits at the top of the content area and is announced to screen readers. It has a **× close button** (`aria-label` "Mesajı kapat"). **Success and info messages go away by themselves after about 5 seconds** (`PageMessage`, no fade with reduced motion); **errors and warnings stay** until they are closed or the problem is fixed. A standing note that is not the answer to an action (an archived course, a plan limit) is `sticky` and stays. Legal or KVKK notes before an export are a short amber notice with the tick box inside it.
- **Statuses:** a **pill** with a dot and a word (`.pill.ok` / `.warn` / `.bad` / neutral / `.info`); colour only helps. The colour follows the meaning (decided 2026-12-10), in `StatusText`: **green** accepted, paid, active; **red** every negative end (Kabul edilmedi, Reddedildi, Geri çekildi, Ayrıldı, Kurstan çıkarıldı, İptal edildi, Kurs kaldırıldı) and overdue; **amber** waiting for the tryout (Seçme bekleniyor); **grey** sent, waiting, in review (Gönderildi, Beklemede, İnceleniyor). Blue (`.info`) is for "new" and badges. Same tokens in light and dark (`--success`, `--error`, `--warning`, `--neutral-soft`).
- **Tables:** on a surface (`.table-frame`), header in small faint text, no header band, no row lines; the row under the pointer gets `--sunk`; cells don't wrap; amounts right-aligned.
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
| Language switch (TR / EN): footer of public and sign-in pages, Hesap menu in the panels | `src/components/LanguageSwitch.vue` |
| Switch (on / off, `role="switch"`) | `src/components/ui/SwitchField.vue` |
| Admin panel frame (left menu on wide screens, a "Menü" button on phones, "Admin" label by the wordmark) | `src/layouts/AdminLayout.vue` |
| **Data table** for the admin lists: a header, one row per item, the first column a link (`firstTo`), empty values "–", cells replaced with a `cell-<key>` slot; on a `.table-frame`, no lines. Never an email, phone or birth date column | `src/components/admin/DataTable.vue` |
| Note field of an admin action (500 characters, "kişisel veri yazmayın", counter) and the confirm step that holds it (nothing is sent before confirming, a note over 500 is refused) | `src/components/admin/NoteField.vue`, `AdminActionDialog.vue` |

Buttons are CSS classes in `main.css`: `.btn` (filled primary), `.secondary` (soft tint), `.danger` (soft red; `.danger.strong` filled, in the delete dialog only), `.quiet` (text), `.small`, `.block` (full width; a button is not full width by default), `.btn-row` for a row of buttons. Also in `main.css`: `.surface` / `.card` (panel), `.chips` + `.chip`, `.seg`, `.pill`, `.pair`, `.field-row`, `table.rows` / `table.data` in a `.table-frame`, `.alert`.
