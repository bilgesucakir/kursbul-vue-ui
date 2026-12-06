# Admin panel (web)

Spec written 2026-12-06 at the owner's request; **not built yet**. It is part of UI 10 and can be moved earlier. It lists every tab, what each shows, every action (including the delete buttons), and which API call each one uses. Calls marked **NEW** don't exist yet and must be built in the API first (section 9 lists them as one API step).

API reference: `kursbul-api/docs/23-api-admin.md` (admin routes), doc 11 (activity log), doc 07 (privacy), doc 27 (membership), doc 25 (images). Design rules: [../DESIGN.md](../DESIGN.md).

## 1. Who and how

- Only accounts of type `ADMIN` (made by SQL, `kursbul-api/docs/setup/admin-account.md`). Today that is the owner's Google account.
- Route group **`/admin/...`** in its own frame, `AdminLayout`, built like the provider panel: a left menu on desktop and a menu button on phones. It has a small "Admin" label next to the wordmark so it is never mistaken for the public site.
- Route meta `adminOnly`. The guard sends everyone else to the home page; the API still decides (403 `FORBIDDEN`).
- The "Hesap" menu shows **Yönetim paneli** only for admins.
- **Every view of a person or a report is logged by the API.** The panel shows a short line on those pages: "Bu görüntüleme kayda alınır." ("This view is logged.")
- Admin routes are rate-limited to 120 requests a minute per admin, so lists use pages, never "load everything".
- **Before the panel is used on the live system:** two-factor sign-in for admins (API doc 23 "Not built"). Until then the admin signs in with Google, protected by Google's own 2FA.

## 2. Menu (tabs)

| Tab | Route | What it is for |
|---|---|---|
| Genel bakış | `/admin` | numbers at a glance and the open-report count |
| Şikayetler | `/admin/reports` | the report queue: the main daily job |
| Hesaplar | `/admin/accounts` | find and manage one person's account |
| Kurumlar | `/admin/providers` | every provider, including inactive ones |
| Kurslar | `/admin/courses` | every course, including drafts and held ones |
| Görseller | `/admin/images` | newest pictures, for spotting bad uploads |
| Üyelikler | `/admin/memberships` | plans, free periods, store purchases |
| Dallar | `/admin/branches` | branches typed as "Diğer" by providers, to add to the fixed list |
| Etkinlik kaydı | `/admin/activity` | the whole activity log with filters |

Messages have no tab of their own: the admin reads a message only through a report about it (doc 06 rule).

## 3. Tabs in detail

### 3.1 Genel bakış — NEW `GET /admin/overview`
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
- **Find:** by exact email, `POST /admin/accounts/lookup` (the email goes in the body, never the URL). No partial matches, by design (doc 23 "listing or searching accounts: not by design").
  - The owner asked to *see everything*. A **list** of accounts would be NEW `GET /admin/accounts?type=&status=&page=` showing name, type, status and created date, but no email or phone in the list.
  - This is **decision A1 for the owner** (section 8): privacy rules allow it if every list view is logged.
- **Account page:** `GET /admin/accounts/{id}` (logged). Shows:
  - name, email, phone, birth date, home place, status, email verified, has a password;
  - linked sign-in methods (Google / Apple), the provider membership with role, and the created date.
  - NEW: counts of applications, saved courses, conversations and reports made, without their contents.
- **Actions:**
  - **Askıya al** (suspend) / **Yeniden etkinleştir** (reactivate): `POST /admin/accounts/{id}/suspend|reactivate` with a note. Suspending logs the person out everywhere. Admin accounts are protected.
  - **Hesabı sil** (delete account, red, needs confirmation): NEW `DELETE /admin/accounts/{id}`, with a note.
    - It runs the same deletion as the person's own "delete account".
    - The API must refuse when the account is the only owner of a provider (delete or hand over the provider first), and must refuse admin accounts.
    - The confirm step names the account and says "Bu işlem geri alınamaz."
  - Link to its activity: Etkinlik kaydı filtered by this account.

### 3.4 Kurumlar
- **List:** NEW `GET /admin/providers?q=&active=&visible=&type=&page=`, searching by name. Columns:
  - name, type, city, active, publicly visible, plan, number of courses, created date.
  - Inactive and hidden providers are included.
- **Provider page:** `GET /admin/providers/{id}` (logged). Shows:
  - the profile, members (name, role, account status; no emails), membership state and plan, and locations;
  - NEW: its courses, pictures and counts of applications and reports.
- **Actions:**
  - **Yayından kaldır** (deactivate) / **Etkinleştir** (activate): `POST /admin/providers/{id}/deactivate|activate` with a note. The note is shown to the provider's team, so it is written for them.
  - **Kurumu sil** (delete provider, red, confirmation): NEW `DELETE /admin/providers/{id}` with a note.
    - It runs the same deletion as the owner's own deletion: locations, courses, pictures (files queued for R2 deletion), invitations and threads.
    - The confirm step lists what goes with it, with counts.
  - Links: its courses, its activity.

### 3.5 Kurslar
- **List:** NEW `GET /admin/courses?q=&status=&type=&providerId=&onHold=&page=`. Columns:
  - name, provider, type, status, admin hold, accepting applications, publicly visible, updated date.
- **Course page:** NEW `GET /admin/courses/{id}`, with all fields as the provider sees them, plus the hold note. The public course page works only for published courses, so a draft can't be checked there.
- **Actions:**
  - **Yayından kaldır** (unpublish + admin hold): `POST /admin/courses/{id}/unpublish` with a note the provider sees.
  - **Askıyı kaldır** (release the hold): `POST /admin/courses/{id}/release-hold`. The provider then publishes again itself.
  - **Kursu sil** (delete course, red, confirmation): NEW `DELETE /admin/courses/{id}` with a note.
    - Doc 16 rules for deleting a course with applications apply.
    - The confirm step says how many applications and members are affected.

### 3.6 Görseller
- **List:** NEW `GET /admin/images?kind=&providerId=&page=`, newest first. Each thumbnail shows its kind (logo, cover, course, venue) and its provider.
- **Action:** **Görseli sil** (delete picture, red, confirmation): `DELETE /admin/images/{id}` with a note. This call exists; the files are queued for deletion from R2.

### 3.7 Üyelikler
- **List:** NEW `GET /admin/memberships?state=&plan=&source=&page=`. Columns:
  - provider, plan (Başlangıç / Profesyonel / free period), state, source (App Store / Google Play), expires, auto-renew.
- Read-only. Refunds and cancellations happen in App Store Connect / Play Console, not here.
- Possible later actions (decision A3): extend a free period, give a plan by hand (for example to a partner club).

### 3.8 Dallar (custom branches)
- **List:** NEW `GET /admin/custom-branches`. The "Diğer" (other) branch names providers typed (`course.custom_branch_name`), grouped, with how many courses use each name.
- **Action:** NEW **Listeye ekle** (add to the fixed list): choose the type, category and parent branch, then confirm.
  - The courses using that name move to the new branch.
  - Until this is built, popular names get added with a migration, as before (Q13b).

### 3.9 Etkinlik kaydı — exists
- `GET /admin/activity` with filters: provider, acting account, subject account, target type, target id, action, kind of actor (manager / user / admin / system), date range. Newest first, with pages.
- Each row: time, who (role and a link to the account), action as Turkish words (the same wording as the provider history), target with a link, and the details.

## 4. Delete buttons: rules for all of them

1. Red `danger` button, never the main button on the page.
2. Always the shared `ConfirmDialog`. The title names the item, the text lists what goes with it, with counts, and "Bu işlem geri alınamaz." follows.
3. An optional note field in the dialog. It goes to the activity log, and for provider and course actions the provider's team sees it.
4. After success: back to the list with a message at the top of the page ("… silindi.").
5. Every delete is an API call that **logs** the action (NEW actions `ADMIN_ACCOUNT_DELETED`, `ADMIN_PROVIDER_DELETED`, `ADMIN_COURSE_DELETED`; `ADMIN_IMAGE_REMOVED` exists).
6. Softer actions stay available and come first: suspend before delete, deactivate before delete, unpublish before delete.

## 5. Data shown and privacy (doc 07)

- Lists never show email, phone or birth date. Those appear only on the single account page, and that view is logged.
- Message text is visible only inside a report.
- Health data from applications (height, weight, special needs) is **never** shown in the admin panel.
- Notes must not contain personal data; the note fields say so.

## 6. Front-end pieces

- `src/layouts/AdminLayout.vue`, `src/views/admin/*View.vue` (one per tab plus the detail pages), `src/api/admin.ts`, and types in `src/api/types.ts`.
- Reuses: `ConfirmDialog`, `PageMessage`, `PagerNav`, `StatusText`, `EmptyState`, `ErrorState`, `SkeletonRows`, `FormField`.
- New shared part: a simple data table (sortable header, one row per item, links in the first column). Add it to DESIGN.md section 8 when built.
- All strings in `src/i18n` (Turkish uses siz); the admin panel is also translated, like the rest.

## 7. Tests

- The guard sends non-admins away.
- Every delete button opens the confirm step, and nothing is sent before confirming.
- Notes over 500 characters are refused in the form.
- No list renders an email address.

## 8. Decisions for the owner

| # | Question | Suggestion |
|---|---|---|
| A1 | Account **list** (not only exact-email lookup)? | yes, paged, without emails or phones in the list, each page view logged |
| A2 | Delete by admin (accounts, providers, courses)? | yes, as above, with softer actions first |
| A3 | Membership actions (extend the free period, give a plan by hand)? | later, read-only first |
| A4 | Two-factor sign-in for admins before live use? | yes |

## 9. API work needed first (one API step)

All the NEW routes above, under `/api/v1/admin`, admin only, logged, with tests in the `AdminAccessMatrixTest` style:
- `GET /admin/overview`
- `GET /admin/accounts` (if A1), plus the counts on the account view
- `DELETE /admin/accounts/{id}`
- `GET /admin/providers`, plus the extra provider-view parts
- `DELETE /admin/providers/{id}`
- `GET /admin/courses` and `GET /admin/courses/{id}`
- `DELETE /admin/courses/{id}`
- `GET /admin/images`
- `GET /admin/memberships`
- `GET /admin/custom-branches` and the "add to list" action
- three new activity actions
- admin 2FA (if A4)
