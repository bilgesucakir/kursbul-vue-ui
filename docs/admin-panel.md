# Admin panel (web)

Spec written 2026-12-06 at the owner's request and updated the same day with the owner's answers (section 8); **the foundation is built (UI 10, 2026-12-09), see section 10 for what exists**. It lists every tab, what each shows, every action (including the delete buttons), and which API call each one uses. The calls below exist in the API (doc 23 is the truth); only reading conversations per course or provider (A5) is not built, because it waits for the privacy text.

API reference: `kursbul-api/docs/23-api-admin.md` (admin routes), doc 11 (activity log), doc 07 (privacy), doc 27 (membership), doc 25 (images). Design rules: [../DESIGN.md](../DESIGN.md).

## 1. Who and how

- Only accounts of type `ADMIN` (made by SQL, `kursbul-api/docs/setup/admin-account.md`). Today that is the owner's Google account.
- Route group **`/admin/...`** in its own frame, `AdminLayout`, built like the provider panel: a left menu on desktop and a menu button on phones. It has a small "Admin" label next to the wordmark so it is never mistaken for the public site.
- Route meta `adminOnly`. The guard sends everyone else to the home page; the API still decides (403 `FORBIDDEN`).
- The "Hesap" menu shows **Yönetim paneli** only for admins.
- **Every view of a person or a report is logged by the API.** The panel shows a short line on those pages: "Bu görüntüleme kayda alınır." ("This view is logged.")
- Admin routes are rate-limited to 120 requests a minute per admin, so lists use pages, never "load everything".
- **Two-factor sign-in is required** (API doc 23 section 9): an admin without it gets 403 `ADMIN_2FA_REQUIRED` from every admin route and is sent to `/admin/two-factor` to set it up (section 10).

## 2. Menu (tabs)

| Tab | Route | What it is for |
|---|---|---|
| Genel bakış | `/admin` | numbers at a glance and the open-report count |
| Şikayetler | `/admin/reports` | the report queue: the main daily job |
| Hesaplar | `/admin/accounts` | find and manage one person's account |
| Kurumlar | `/admin/providers` | every provider, including inactive ones |
| Kurslar | `/admin/courses` | every course, including drafts and held ones |
| Başvurular | `/admin/applications` | every application, with filters |
| Görseller | `/admin/images` | newest pictures, for spotting bad uploads |
| Üyelikler | `/admin/memberships` | plans, free months, store purchases |
| Branşlar | `/admin/branches` | every course type (kurs tipi) with its categories, branches and sub-branches, and the names providers typed as "Diğer" |
| Kampanyalar | `/admin/promotions` | sponsor deals for Kursbul users, entered by the admin (built; section 3.11) |
| Etkinlik kaydı | `/admin/activity` | the whole activity log with filters |

Messages have no tab of their own. The admin reads them **inside a course** (Kurslar › course › Mesajlar) or **inside a provider** (Kurumlar › provider › Mesajlar), and through reports (owner decision 2026-12-06, section 8 A5).

### Rules for every detail page
- **Show everything:** every field the account, provider or course has, and every option that was selected (type, branch, lesson format, age groups or grades, days and times, prices, accessibility answers, transit stops, social links), with empty fields shown as "–", not hidden.
- **Edit everything:** each detail page has **Düzenle** (edit) next to its sections. The forms are the same as the provider's own forms (UI 3, UI 4), filled in, so an admin can correct a provider's info, a course, a location, or an account's name and phone. Each save asks for a short note; the note and the changed fields go to the activity log, and for provider and course edits the provider's team sees "Kursbul tarafından düzenlendi" with the note.

## 3. Tabs in detail

### 3.1 Genel bakış — `GET /admin/overview`
Counts only, no names:
- accounts by type (user / provider manager / admin) and by status (active / suspended);
- providers (active / inactive / hidden because every manager is suspended);
- courses by status (published / draft / archived / on admin hold);
- applications in the last 30 days;
- open reports. The number links to Şikayetler.

### 3.2 Şikayetler — exists
- **List:** `GET /admin/reports?status=&targetType=&page=&size=`. Open reports come first, oldest first. Filters: status, target type. Columns: date, target type, reason, reporter name, status.
- **Detail:** `GET /admin/reports/{id}` (logged). Shows the reported thing with its context:
  - a message, with up to 5 messages before and after it from the same thread;
  - a course card;
  - a provider card;
  - a picture.
- **Actions on the report:**
  - **Çözüldü** `POST .../resolve` and **Yoksay** `POST .../dismiss`, each with an optional internal note (max 500 characters; the field says "no personal data").
  - Closing a report does not act on the target. That is a separate button:
- **Shortcuts to the target**, each opening the same confirm step as in its own tab:
  - remove the message;
  - take the course down;
  - deactivate the provider;
  - delete the picture;
  - suspend the account.

### 3.3 Hesaplar
- **Find by email:** exact email, `POST /admin/accounts/lookup` (the email goes in the body, never the URL). No partial matches, by design (doc 23 "listing or searching accounts: not by design").
- **List (A1):** `GET /admin/accounts?type=&status=&q=&page=`, searching by name, showing name, type, status and created date, but no email or phone. Every page view is logged.
- **Account page:** `GET /admin/accounts/{id}` (logged). Shows:
  - name, email, phone, birth date, home place, status, email verified, has a password;
  - linked sign-in methods (Google / Apple), the provider membership with role, and the created date.
  - counts of applications, saved courses, conversations and reports made, without their contents.
- **Actions:**
  - **Düzenle** (edit): name, phone, birth date, home place. `PATCH /admin/accounts/{id}` with a note. The email is not edited here: it changes only through the person's own email-change flow (it needs the code sent to the new address).
  - **Askıya al** (suspend) / **Yeniden etkinleştir** (reactivate): `POST /admin/accounts/{id}/suspend|reactivate` with a note. Suspending logs the person out everywhere. Admin accounts are protected.
  - **Hesabı sil** (delete account, red, needs confirmation): `DELETE /admin/accounts/{id}`, with a note.
    - It runs the same deletion as the person's own "delete account".
    - The API must refuse when the account is the only owner of a provider (delete or hand over the provider first), and must refuse admin accounts.
    - The confirm step names the account and says "Bu işlem geri alınamaz."
  - Link to its activity: Etkinlik kaydı filtered by this account.

### 3.4 Kurumlar
- **List:** `GET /admin/providers?q=&active=&visible=&type=&page=`, searching by name. Columns:
  - name, type, city, active, publicly visible, plan, number of courses, created date.
  - Inactive and hidden providers are included.
- **Provider page:** `GET /admin/providers/{id}` (logged). Shows:
  - the whole profile, members (name, role, account status; no emails), membership state and plan, and locations with every answer;
  - its courses, pictures, applications and reports;
  - **Mesajlar**: the provider's conversations, grouped by course; opening one shows the whole thread (logged).
- **Actions:**
  - **Düzenle** (edit) the profile and each location: `PATCH /admin/providers/{id}` and `PATCH /admin/providers/{id}/locations/{locationId}`, with a note.
  - **Yayından kaldır** (deactivate) / **Etkinleştir** (activate): `POST /admin/providers/{id}/deactivate|activate` with a note. The note is shown to the provider's team, so it is written for them.
  - **Kurumu sil** (delete provider, red, confirmation): `DELETE /admin/providers/{id}` with a note.
    - It runs the same deletion as the owner's own deletion: locations, courses, pictures (files queued for R2 deletion), invitations and threads.
    - The confirm step lists what goes with it, with counts.
  - Links: its courses, its activity.

### 3.5 Kurslar
- **List:** `GET /admin/courses?q=&status=&type=&providerId=&onHold=&page=`. Columns:
  - name, provider, type, status, admin hold, accepting applications, publicly visible, updated date.
- **Course page:** `GET /admin/courses/{id}`, with all fields as the provider sees them, plus the hold note. The public course page works only for published courses, so a draft can't be checked there. Tabs on the page:
  - **Bilgiler** (all fields and selected options), **Başvurular** (this course's applications), **Üyeler** (accepted members), **Mesajlar** (this course's conversations; opening one shows the whole thread, logged).
- **Actions:**
  - **Düzenle** (edit) every field: `PATCH /admin/courses/{id}` with a note.
  - This includes the course's **İndirim** (discount: percent or amount, end date), with the same rules as the kurum's own form ([tabs/panel-courses.md](tabs/panel-courses.md) section 3a). İndirim belongs to the course; it is **not** a Kampanya (sponsor promotions, section 3.11), and the two never share a page, a field or a word.
  - **Yayından kaldır** (unpublish + admin hold): `POST /admin/courses/{id}/unpublish` with a note the provider sees.
  - **Askıyı kaldır** (release the hold): `POST /admin/courses/{id}/release-hold`. The provider then publishes again itself.
  - **Kursu sil** (delete course, red, confirmation): `DELETE /admin/courses/{id}` with a note.
    - Doc 16 rules for deleting a course with applications apply.
    - The confirm step says how many applications and members are affected.

### 3.6 Başvurular
- **List:** `GET /admin/applications?status=&courseId=&providerId=&type=&from=&to=&page=`, newest first. Columns: date, course, provider, applicant name, status. No email or phone in the list.
- **Application page:** `GET /admin/applications/{id}` (logged): every answer and the status history.
  - **Health data** (height, weight, support needs) is never shown here (A6).
- **Actions:** none that change the decision: accepting or declining is the provider's job. A wrong or abusive application is handled through Şikayetler.

### 3.7 Görseller
- **List:** `GET /admin/images?kind=&providerId=&page=`, newest first. Each thumbnail shows its kind (logo, course, venue; there is no cover photo since 2026-12-13) and its provider.
- **Action:** **Görseli sil** (delete picture, red, confirmation): `DELETE /admin/images/{id}` with a note. This call exists; the files are queued for deletion from R2.

### 3.8 Üyelikler
- **List:** `GET /admin/memberships?state=&plan=&source=&page=`. Columns:
  - provider, plan (Başlangıç / Profesyonel, "· ücretsiz ay" in the free month; filter by plan), state, source (App Store / Google Play), expires, auto-renew.
- Refunds and cancellations happen in App Store Connect / Play Console, not here.
- **One action (A3):** **Planı değiştir**: switch a provider between Başlangıç and Profesyonel by hand, only to fix a problem (for example a store purchase that did not arrive). `POST /admin/providers/{id}/membership/plan` with the plan and a required note; logged. No other membership actions.

### 3.9 Branşlar
- **The whole list:** all 5 course types (Spor, Sanat, Müzik, El İşi & Hobi, Eğitim), each opening into its categories, branches and sub-branches, with how many courses use each. Reads the public reference routes (API doc 14) plus counts in `GET /admin/branches`, including inactive ones.
- **"Diğer" names:** `GET /admin/custom-branches`. The branch names providers typed (`course.custom_branch_name`), grouped, with how many courses use each name.
- **Action:** **Listeye ekle** (add to the fixed list): choose the type, category and parent branch, then confirm.
  - The courses using that name move to the new branch.
  - Built (UI 10 follow-up): see section 10.

### 3.10 Etkinlik kaydı — exists
- `GET /admin/activity` with filters: provider, acting account, subject account, target type, target id, action, kind of actor (manager / user / admin / system), date range. Newest first, with pages.
- Each row: time, who (role and a link to the account), action as Turkish words (the same wording as the provider history), target with a link, and the details.

### 3.11 Kampanyalar
- **Only the admin enters promotions.** They are sponsor deals (owner's example: a sports brand gives Kursbul users 10% off on its website for a week, with a code). They are **not** tied to kurums or courses; kurums can't create them.
- **List:** sponsor, title, dates, state (Taslak, Yayında, Bitti), newest first. **Form:** sponsor name, optional logo, title and text (TR and EN), code (optional), sponsor link (https), start and end, order on the page. Actions: Kaydet (draft), Yayınla, Bitir, Sil (drafts only).
- Users are meant to see them on a Kampanyalar page ([tabs/promotions.md](tabs/promotions.md)); that user page is planned, not certain, and **not built** (no route yet). API structure: `kursbul-api/docs/28-promotions.md`.

## 4. Delete buttons: rules for all of them

1. Red `danger` button, never the main button on the page.
2. Always the shared `ConfirmDialog`. The title names the item, the text lists what goes with it, with counts, and "Bu işlem geri alınamaz." follows.
3. An optional note field in the dialog. It goes to the activity log, and for provider and course actions the provider's team sees it.
4. After success: back to the list with a message at the top of the page ("… silindi.").
5. Every delete is an API call that **logs** the action (actions `ADMIN_ACCOUNT_DELETED`, `ADMIN_PROVIDER_DELETED`, `ADMIN_COURSE_DELETED`; `ADMIN_IMAGE_REMOVED` exists).
6. Softer actions stay available and come first: suspend before delete, deactivate before delete, unpublish before delete.

## 5. Data shown and privacy (doc 07)

- Lists never show email, phone or birth date. Those appear only on the single account page, and that view is logged.
- Message text is visible inside a report, a course's Mesajlar and a provider's Mesajlar (A5). Every thread opened is logged.
- Health data from applications (height, weight, support needs) is **not** shown in the admin panel (A6).
- Notes must not contain personal data; the note fields say so.

## 6. Front-end pieces

- `src/layouts/AdminLayout.vue`, `src/views/admin/*View.vue` (one per tab plus the detail pages), `src/api/admin.ts`, and types in `src/api/types.ts`.
- Reuses: `ConfirmDialog`, `PageMessage`, `PagerNav`, `StatusText`, `EmptyState`, `ErrorState`, `SkeletonRows`, `FormField`.
- Shared parts: see DESIGN.md section 8.
- All strings in `src/i18n` (Turkish uses siz); the admin panel is also translated, like the rest.

## 7. Tests

- The guard sends non-admins away.
- Every delete button opens the confirm step, and nothing is sent before confirming.
- Notes over 500 characters are refused in the form.
- No list renders an email address.

## 8. Decisions (owner, 2026-12-06)

| # | Question | Answer |
|---|---|---|
| A1 | Account **list**, not only exact-email lookup? | **Yes.** Paged, without emails or phones in the list, each page view logged |
| A2 | Delete by admin (accounts, providers, courses)? | **Yes**, with the softer actions first |
| A3 | Membership actions? | **Only** switching the plan between Başlangıç and Profesyonel, to fix a problem |
| A4 | Two-factor sign-in for admins before live use? | **Yes** |
| A5 | Can the admin read conversations outside reports? | **Yes**, per course and per provider. Needs first: API doc 06 and doc 07 changed ("only the two sides and the admin for a report" no longer holds), and the **Aydınlatma Metni** must say that Kursbul staff can read messages for support and safety. Every thread opened is logged |
| A6 | Health data (height, weight, support needs) on the admin's application page? | **No**, never shown to the admin |
| A7 | Edit by admin? | **Yes**, everything the provider or the person can edit, except the email; with a note, logged, and shown to the provider's team for provider and course edits |

## 9. API routes this panel uses (all exist; API doc 23 is the truth)

All the routes above, under `/api/v1/admin`, admin only, logged, with tests in the `AdminAccessMatrixTest` style:
- `GET /admin/overview`
- `GET /admin/accounts` (A1), plus the counts on the account view
- `DELETE /admin/accounts/{id}`
- `GET /admin/providers`, plus the extra provider-view parts
- `DELETE /admin/providers/{id}`
- `GET /admin/courses` and `GET /admin/courses/{id}`, with the course's applications, members and conversations
- `GET /admin/applications` and `GET /admin/applications/{id}`
- conversations by provider and by course, and one whole thread (**not built**: waits for A5's doc and privacy-text change)
- `PATCH` for accounts, providers, locations and courses (A7), with a new activity action `ADMIN_EDITED`
- `POST /admin/providers/{id}/membership/plan` (A3)
- `GET /admin/branches` (counts per type, category, branch and sub-branch)
- `DELETE /admin/courses/{id}`
- `GET /admin/images`
- `GET /admin/memberships`
- `GET /admin/custom-branches` and the "add to list" action
- three new delete actions
- admin 2FA (A4)
## 10. What is built (UI 10 foundation, 2026-12-09)

**Frame and guard.** `AdminLayout` (route meta `layout: 'admin'`, `adminOnly`): the site header with a small "Admin" label next to the wordmark, a left menu on wide screens and a "Menü" button on phones. The guard (`router/index.ts`) sends everyone who is not an ADMIN to `/` (`session.isAdmin`, from the account type; the API still decides). The account menu shows **Yönetim paneli** for admins only. Any admin call that answers 403 `ADMIN_2FA_REQUIRED` sends the admin to `/admin/two-factor` (central: `onTwoFactorRequired` in `src/api/admin.ts`, registered by the frame).

**API layer.** `src/api/admin.ts` has a typed function for every route of API doc 23 (reports, moderation actions including message removal, activity, accounts lookup / list / view / edit / delete / suspend / reactivate, providers list / view / edit / location edit / delete / activate / deactivate / plan switch, courses list / view / edit / delete / unpublish / release hold, applications list / view, images list / delete, memberships, branches, custom branches, overview, promotions CRUD and end) and the four two-factor routes. Types are in `src/api/adminTypes.ts`. Rules in the code: the lookup email goes in the body; pages are 1-based in the app and 0-based on the wire; edits send `{note, version, changes}` with PATCH (`PATCH` was added to the client).

| Route | Screen | State |
|---|---|---|
| `/admin` | Genel bakış: counts in small tables, the open reports link to Şikayetler | built |
| `/admin/reports`, `/admin/reports/:id` | Şikayetler: list (status, target type, page in the address; open first) and detail with the target context (message with 5 before / after, course, provider, picture), Çözüldü / Yoksay with a note, and shortcuts to act on the target (remove the message, suspend the sender, take the course down, take the provider down, delete the picture), each in the confirm step with a note | built |
| `/admin/activity` | Etkinlik kaydı: every filter of doc 23 in the address, paged, actions as Turkish words | built |
| `/admin/two-factor` | set up two-factor (key as text with a copy button, confirm, recovery codes shown once) | built |
| `/admin/applications` | Başvurular: list, newest first. Filters in the address: status, course type, from / to days (our own range picker), and `providerId` / `courseId` from links (shown as a line with "Filtreyi kaldır"). Columns: date, course, provider, applicant name, status; no email, phone or birth date | built |
| `/admin/applications/:id` | the application page: the logged line, every answer (applicant with phone and birth date, guardian, note, tryout, the provider's answer and notes), the status history built from the API's times, links to the course, provider and account. **No actions.** Health data is never shown (A6): the page reads a fixed list of fields, so even an answer that carried height, weight or support needs shows none of it | built |
| `/admin/images` | Görseller: thumbnail grid, newest first, with kind and provider; filters kind and provider (from a link). **Görseli sil** (red) opens the confirm step with a note (the provider's team sees it), then the list reloads with a message | built |
| `/admin/memberships` | Üyelikler: filters state / plan / source; columns provider, plan, state, source, expires, auto-renew; each row opens `/admin/providers/:id` (the plan switch lives there) | built |
| `/admin/branches` | Branşlar: two pages chosen by `?view=`. The list: the 5 types, each opening (native `details`) to categories, branches and sub-branches with course and published counts and a "Pasif" mark. "Diğer" names (`?view=custom`): per type (filter), paged, with course counts. **Listeye ekle** per "Diğer" name (`PromoteBranchForm`): a new branch (category of that type, Turkish and English names prefilled, optional slug), a sub-branch (pick a parent; no category sent), or "Var olan bir branşa bağla" (`targetBranchId` only); the confirm step (with a note) says how many courses move; after success the lists reload and "N kurs yeni branşa taşındı." shows. 409 BRANCH_EXISTS for a branch offers to switch to linking onto it | built |
| `/admin/promotions`, `/admin/promotions/new`, `/admin/promotions/:id` | Kampanyalar: list (status filter, newest order from the API) and one form: sponsor name, title and conditions in Turkish and English, optional code, https link, start and end (day picker plus time list), order. Checks before sending: required sponsor and both titles, https link, code characters, lengths, end after start, order 0 to 9999. Actions: **Kaydet** (a draft stays a draft, a live one stays live), **Yayınla**, **Bitir** (live only, confirm first), **Sil** (drafts only, confirm first, back to the list with a message). An ended one is read-only. Errors as words (PROMOTION_NOT_ACTIVE, PROMOTION_NOT_DRAFT, PROMOTION_ENDED, STALE_VERSION, INVALID_URL ...). **No logo:** the API has no logo route yet (doc 28 section 5). The delete confirm has no note field because the delete route takes none | built |
| `/admin/accounts`, `/admin/accounts/:id` | Hesaplar: paged list (type, status, name search, page in the address; no email, phone or birth date) and "E-postayla bul" (exact email in the body of a POST, never in the address; the account page opens with the answer, so the view is logged once). Account page: every field (empty = "–"), "Bu görüntüleme kayda alınır.", password yes/no, memberships with role, counts, links to Etkinlik kaydı (about / by this account). Düzenle (name, phone, home place; `{note, changes}` with only changed fields, note required), Askıya al / Yeniden etkinleştir, Hesabı sil (red, last, "Bu işlem geri alınamaz."; 409 SOLE_PROVIDER_OWNER and ADMIN_ACCOUNT_PROTECTED said in words) | built |
| `/admin/providers`, `/admin/providers/:id` | Kurumlar: list (name search, type, active, visible; columns per 3.4). Provider page: summary, whole profile (the kurum's own read routes), members without emails, membership and plan, locations with every answer, its courses (links to the admin course page), counts. Düzenle: a compact form for the main fields (type, name, about, working hours, activities, ages, contact, social links, staff experience, notes) built on `src/panel/providerForm.ts` and the hours picker, and a compact location form (name, mahalle, address, show exact address, primary, accessibility answers); both send `{note, version, changes}` with only changed fields. Yayından kaldır / Etkinleştir (note shown to the team), Planı değiştir (STARTER/PRO, required note), Kurumu sil (red; the confirm lists courses, locations, members) | built |
| `/admin/courses`, `/admin/courses/:id` | Kurslar: list (name search, status, type, provider, on hold). Course page: every field and selected option (`src/admin/courseFacts.ts`), hold note, counts. Düzenle reuses the kurum's own course form (Bilgiler and Program ve ücret, İndirim included) by providing the same editor context; sends `{note, version, changes}`. Yayından kaldır, Askıyı kaldır, Kursu sil (409 COURSE_HAS_APPLICATIONS in words) | built |

**Shared parts** (DESIGN.md section 8): `ListTools` (the filters of every list work at once; Etkinlik kaydı keeps its four id fields behind Daha fazla filtre with Uygula), `DataTable`, `NoteField`, `AdminActionDialog` (the confirm step with the note; nothing is sent before confirming, a note over 500 characters is refused), `ReportStatus`. Helpers in `src/admin/`: `note.ts` (500 limit), `errors.ts` (admin and two-factor error words, never server text), `activity.ts` (target links, details text, filters from the address), `clipboard.ts`. Strings: `t.admin` and `t.twoFactor` in `src/i18n`.

**Decisions.** The report detail offers "suspend the sender" for a message report (the sender is the account of the reported message) and no account shortcut for course and provider reports (the provider's managers are on the provider page, a later tab). A message removal replaces the text with the API's marker, which the page shows as "Bu mesaj kaldırıldı.". The notes of unpublish and deactivate are shown to the provider's team (the dialog says so). Tests: `src/api/admin.test.ts`, `src/router/adminGuard.test.ts`, `src/auth/twoFactor.test.ts`, `src/views/admin/adminViews.test.ts`, `src/components/admin/adminMenu.test.ts`, and for Başvurular, Görseller, Üyelikler, Branşlar and Kampanyalar `src/views/admin/adminCatalog.test.ts` (no "@" in lists, no health data on the application page even when the answer carries it, delete and end open the confirm step before sending, promotion form checks and status actions). Strings of those five tabs: `t.adminCatalog`; helpers `src/admin/query.ts` (address parameters) and `src/admin/promotion.ts` (form checks and conversion). Kampanya (sponsor deal) and İndirim (a course's own discount) share no word, field or page.

**Hesaplar, Kurumlar, Kurslar: decisions and gaps.** Every state change (suspend, reactivate, deactivate, activate, unpublish, release, delete) goes through the confirm step with a note; edits and the plan switch need a note (1 to 500 characters) and send nothing without one. **No Mesajlar tab**: owner decision A5 needs the privacy-text change first, so the provider and course pages say that conversations are not shown (only counts). The account page does not show linked Google / Apple logins (the admin account view has no such list; only "password yes/no") and does not edit the birth date (the API refuses it). The provider edit form now has key people (clubs and schools only; same fields and limits as the kurum's page) and the structured disability answers (yes/no, approach, types, other text; plus staff experience and notes); edits still send only changed fields. The location edit form has the kurum's own pin picker (set, move or clear; latitude and longitude go together; clearing also turns off "show exact address"). **Transit stops** (`AdminTransitStops`): remove stops or type new ones, then `PUT /admin/providers/{id}/locations/{locationId}/transit-stops` `{note, stops}` replaces the list (the admin has no suggestions route; note required). **Pictures:** the admin API has no upload, only delete; the provider page shows the kurum's logo, cover, course and venue pictures (first 24, from `GET /admin/images?providerId=`), says the kurum uploads them, and links to `/admin/images?providerId=`. Strings `t.adminRecords.provider.*` and `t.adminCatalog.branches.promote`. Tests: `src/views/admin/adminRecordsGaps.test.ts`, `adminCatalog.test.ts` (Listeye ekle), `src/api/admin.test.ts`. The map picker is tested without a basemap file (text only). Strings: `t.adminRecords`. Tests: `src/views/admin/adminRecords.test.ts`.
