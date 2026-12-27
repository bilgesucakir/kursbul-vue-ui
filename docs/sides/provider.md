# Provider side: the Kurum paneli (web)

Written 2026-12-06 from the owner's decisions of the same day. **Built** (UI 3 to 12). This page is the original plan plus the decisions that still hold: what the panel is for, how it is laid out, how every page looks, and which API call each page uses. The as-built notes of each page are in its own page in [../tabs/](../tabs/); the user side is in [user.md](user.md), the admin side in [../admin-panel.md](../admin-panel.md). Design rules: [../../DESIGN.md](../../DESIGN.md).

## 1. Who it is for and what it must do

A **provider manager** (`PROVIDER_MANAGER`) runs one kurum: a sports club, a music school, an art atelier, a private tutor. Most are small; many are one person doing everything between lessons, often on a laptop at a reception desk, sometimes late in the evening. The panel's job, in order:

1. **Answer people:** new applications and messages must never be missed.
2. **Keep courses right:** schedule, price and places are what parents read.
3. **Look after the kurum:** its page, addresses, team and plan, changed rarely.

So the panel opens on what is waiting, not on numbers, and the rarely used things sit together under **Kurum**.

**One rule decides where things go (owner, 2026-12-06):** everything the kurum adds, edits or deletes is inside the panel. Outside it there are only **Kurs ara** (look at other courses like anyone) and **Profilim** (the person's own account), both in the shared site header.

## 2. Frame

```
┌──────────────────────────────── 1200px ───────────────────────────────┐
│ kursbul Kurumlar   Kurs ara  Kurum paneli  (bell) TR EN  (o) Hesap v  │  shared SiteHeader
│         için                                                          │
├───────────────┬───────────────────────────────────────────────────────┤
│ Demo Voleybol │ Page title                          [main action]     │
│ Kulübü        │ one line saying what this page is for (optional)      │
│               │                                                       │
│ Genel bakış   │ page content, max 680px for text; tables may use      │
│ Kurslar       │ the full content width                                │
│ Öğrenciler    │                                                       │
│ Aidat         │                                                       │
│ Malzeme       │                                                       │
│ Başvurular  5 │                                                       │
│ Mesajlar      │                                                       │
│ İstatistikler │                                                       │
│ Kurum         │                                                       │
│   Bilgiler    │                                                       │
│   Konumlar    │                                                       │
│   Ekip        │                                                       │
│   Üyelik      │                                                       │
│   Ayarlar     │                                                       │
└───────────────┴───────────────────────────────────────────────────────┘
```

- **Header:** the same `SiteHeader` as the public site. For managers the wordmark is the lockup "kursbul **Kurumlar / için**" and goes to the main page; "Kurum paneli" is marked on every panel page.
- **Side menu (15rem):** the kurum's logo (40px) beside its name, the role in small text under the name (a switcher if the person ever manages more than one; today `UNIQUE(account_id)` makes it one). Then the items (DESIGN.md section 6). The **Kurum** pages show under it only while one of them is open.
- **Bell:** the header also has the notification bell with the unread count; it opens `/panel/notifications` (the same inbox as the user side, inside the panel frame). See [notifications.md](../tabs/notifications.md).
- **Counts** sit at the right end of a menu line, as a small round badge in the primary colour (DESIGN.md section 4): "Başvurular 5" = 5 applications nobody in the kurum has opened yet. Only Başvurular has a count in the menu; unread messages are counted by the bell. No red bubbles: a number is enough and stays calm.
- **Read state is shared by the whole kurum and kept simple (owner, 2026-12-06):** an application or a thread counts as new until **any** manager opens it; opening it clears it for everyone. Who opened it is not stored or shown.
- **Content:** page title (h1, `--fs-title`) on the left, the page's one main action on the right of the same line. Under 900px the menu becomes one row above the content that scrolls sideways (the Kurum pages get a second row of their own); the phone app has its own tab bar (section 7).

## 3. Design plan

Kursbul's system is already decided ([DESIGN.md](../../DESIGN.md)): Grafit with one blue `--primary`, Figtree at 16px, corners by what the thing is (`src/styles/tokens.css`), a 1200px frame, no borders or dividers, light and dark following the device. The panel adds no new colours or fonts. What makes it feel like Kursbul and not a template is **how little it shows at once**: the panel is a reception desk, not a cockpit.

### 3.1 Principles

**No decorative dots (owner 2026-12-24).** A dot appears only where it says something the words around it do not: the status pill, present / absent in Yoklama, a cancelled due, overdue equipment, a type icon. No coloured dot before a course or location name, and no unread dot on a row that is already tinted or bold (Bildirimler, Başvurular). Solid red buttons (Başvuruya kapat, a delete confirm) carry dark text in the dark themes (`--on-error`).

1. **Waiting things first.** The first screen lists what needs an answer, in words ("3 yeni başvuru"), each a link. No dashboard of big numbers on the first screen: numbers live in İstatistikler.
2. **Rows on a panel, not cards.** Lists are rows on one `--surface` panel, separated by space, with no divider lines. No grid of identical cards, no shadows.
3. **Status is a tinted pill with a word, without a dot** (2026-12-26). "Yayında", "Taslak", "Arşivde", "Bekliyor", "Kabul edildi", shown as a `.pill` (the tint and the text in the status colour). The colour never carries meaning alone.
   **The plan is not a status (owner 2026-12-24):** under the kurum name and role in the side card a squarer badge with a tick and no dot, "Profesyonel plan" in the band blue or "Başlangıç planı" quiet, linking to Üyelik (`PanelLayout.vue`, `t.panel.planBadge`). The Android panel home has the same badge under the kurum name.
4. **One main button per page**, top right ("Kurs ekle", "Konum ekle", "Davet gönder"). Everything else is a quiet button or a link.
5. **Forms are one column, 560px**, in sections with an h2 each. Only the long course form keeps a save bar at the bottom of the window while there are unsaved changes: "Kaydedilmemiş değişiklikler var · [Vazgeç] [Kaydet]". Other forms have a Kaydet button.
6. **Every list can be sorted** by the person: date newest / oldest, name A–Z / Z–A, and status where there is one. The sort is a small select at the right of the filter row ("Sırala: En yeni") and lives in the address with the filters.
7. **Empty pages invite the next step** in one sentence and one button, never "Nothing here yet".
8. **Motion only answers an action:** a row that changed status fades its new status in (120ms), a saved form shows its message at the top. Nothing moves on page load. `prefers-reduced-motion` turns even that off.

### 3.2 Parts (as built, DESIGN.md section 8)
- Shared: `PageMessage` (messages at the top of the page, no toasts), `StatusText`, `EmptyState`, `ErrorState`, `SkeletonRows`, `ConfirmDialog`, `FormField`, `PagerNav`, `NavLink`, `TabNav`.
- **Lists** are `table.rows` inside a `.table-frame` (a surface): a header line with the column names in `--fs-small`, faint, sentence case, not capitals; the first column is the link. Under 700px the columns fold under the first one. The admin panel uses `DataTable` for the same look.
- **`PageHeader`** (`src/components/panel/`): the page title (and an optional one-line lead) on the left, the page's actions on the right.
- **`FilterBar`** (`src/components/panel/`): a row of links that set the query (`?status=SUBMITTED`), each with its count, drawn as chips with the current one filled, and room for compact fields (search, selects, dates). Filters are links, so back and forward work and a filtered list can be shared with a colleague.
- **`TabNav`:** the tabs across the top of a course page; blue underline under the current tab, each tab a real route (`/panel/courses/:id/applications`).

### 3.3 Words
Turkish copy follows [DESIGN.md](../../DESIGN.md) section 6 (siz; buttons are short commands). The provider *receives*: "Başvurular", never "Başvurularım". Errors say what happened and what to do; they come from the API's `code`, never its message.

## 4. Pages

| Menu | Route | Tab page | Main action |
|---|---|---|---|
| Genel bakış | `/panel` | [panel-overview.md](../tabs/panel-overview.md) | – |
| Kurslar | `/panel/courses`, one course `/panel/courses/:id/...` | [panel-courses.md](../tabs/panel-courses.md) | Kurs ekle |
| Öğrenciler | `/panel/students`, `/panel/students/new`, `/panel/students/:id` | [panel-students.md](../tabs/panel-students.md) | Öğrenci ekle |
| Aidat | `/panel/dues` (and the course tab `/panel/courses/:id/dues`) | [panel-dues.md](../tabs/panel-dues.md) | Excel'e aktar |
| Malzeme | `/panel/equipment` (and `new`, `import`, `overdue`, `:itemId` with `increase`, `adjust`, `give`, `loans/:loanId/return`) | [panel-equipment.md](../tabs/panel-equipment.md) | Malzeme ekle |
| Başvurular | `/panel/applications` | [panel-applications.md](../tabs/panel-applications.md) | – |
| Mesajlar | `/panel/messages` | [messages.md](../tabs/messages.md) (provider section) | – |
| Bildirimler (the bell in the header, not in the menu) | `/panel/notifications` | [notifications.md](../tabs/notifications.md) | – |
| İstatistikler | `/panel/stats` | [panel-stats.md](../tabs/panel-stats.md) | Dışa aktar (later) |
| Yardım (last item) | `/panel/help` | [panel-help.md](../tabs/panel-help.md) | – |
| Kurum › Bilgiler | `/panel/provider` | [panel-provider.md](../tabs/panel-provider.md) | Kaydet |
| Kurum › Konumlar | `/panel/provider/locations` | same page, section 2 | Konum ekle |
| Kurum › Ekip | `/panel/provider/team` | same page, section 3 | Davet gönder |
| Üyelik (own menu item, not under Kurum; owner 2026-12-23) | `/panel/membership` | same page, section 4 | – |
| Kurum › Ayarlar | `/panel/provider/settings` | same page, section 5 | – |
| (first time) | `/panel/new` | [panel-provider.md](../tabs/panel-provider.md) section 0 | Kurum oluştur |

Also outside the menu: **Kurs ara** ([course-search.md](../tabs/course-search.md)) and **Profilim** ([profile.md](../tabs/profile.md)), shared with the user side.

## 5. Who can do what

Owner decision 2026-12-06: a Kurum yöneticisi (owner) may open the account and hand the daily work to a teacher or coach as Kurum çalışanı (staff), so **staff can do almost everything**.

| | Kurum yöneticisi (`OWNER`) | Kurum çalışanı (`STAFF`) |
|---|---|---|
| Genel bakış, Kurslar (create, edit, delete), Başvurular, Mesajlar, İstatistikler | yes | yes |
| Kurum › Bilgiler, Konumlar (edit) | yes | **yes** |
| Kurum › Ekip (invite, change roles, remove) | yes | a short note (the member list is for owners) |
| Kurum › Üyelik | read only (the plan is bought in the apps) | read only |
| Kurum › Ayarlar (delete the kurum) | yes | hidden |

The API decides (403); the UI only hides what would fail. Read-only pages show the values as text, without empty form fields.

### 5.1 What a Başlangıç kurum does not see (owner 2026-12-23)

A kurum on Başlangıç (`STARTER`, API doc 27) does not see the Pro pages at all: not in the menu, not as a course tab, and an address typed by hand goes to Genel bakış. This replaces the earlier "read only, with a plan note" for these pages. Code: `src/panel/planAccess.ts` (one store with the open kurum's membership; tests in `planAccess.test.ts`).

| Hidden | Where | Plan key |
|---|---|---|
| Öğrenciler (list, Yeni öğrenci, one student) | menu, `/panel/students/*` | `STUDENT_MANAGEMENT` |
| Üyeler tab of a course (students, join requests, davet kodu) | course tabs | `STUDENT_MANAGEMENT` |
| Yoklama tab (list, new, one yoklama) | course tabs | `ATTENDANCE` |
| Aidat (the page and the course tab, one record) | menu, course tabs | `DUES` |
| Malzeme (every page) | menu, `/panel/equipment/*` | `EQUIPMENT` |
| Ekip | Kurum section | `MAX_MANAGERS` = 1: the owner only, no invitations |
| Etkinlikler in Kurs alanı (the switch goes; Duyurular stays) | course Kurs alanı tab | `COURSE_SPACE_EVENTS` |
| Görünürlük (the funnel) and the weekly applications chart built from it | İstatistikler | `STATS_FUNNEL` |
| Talep (demand insights) | İstatistikler | `STATS_DEMAND_INSIGHTS` |

Everything else stays: Genel bakış, Kurslar (up to 10 published), Bilgiler, Program ve ücret, Başvurular, Kurs alanı Duyurular, Mesajlar, Bildirimler, İstatistikler (Başvurular, Kimler başvuruyor), Kurum Bilgiler, Konumlar (up to 2), Üyelik, Ayarlar, Excel exports.

**The four cases (owner 2026-12-23, API doc 27):** Başlangıç, Başlangıç in its free month, Pro, Pro in its free month. The free month is the store's free trial of the plan bought in the app (`freeTrial` true); it has its plan's features, so **Başlangıç in its free month hides the same pages** and Pro in its free month hides nothing. There is no automatic free month at creation: before buying, a kurum prepares drafts.

**Limits (owner 2026-12-23):** Kurslar shows "x/10 kurs" (published) and Konumlar "x/2 konum" for Başlangıç. The API holds Başlangıç to 10 published courses, 2 locations and 1 manager even before launch; past a limit it answers 403 `PLAN_LIMIT_REACHED` with `details`, and the web says which limit ("Başlangıç planınızın sınırına ulaştığınız için … (10 kurs). Daha fazlası için Profesyonel plana geçmeyi düşünebilirsiniz.", `planLimitMessage` in `src/i18n/index.ts`). Other plans only read "Bunun için sınıra ulaştınız."

**When it applies:** `planCode` STARTER (with or without the free month) hides these by the static list (`planFeatures.ts`), also while the API does not enforce the rules yet (before launch every kurum gets the Pro entitlements, but `planCode` says the plan). Other plans: hidden only when the rules are enforced and the API says the entitlement is off. Unknown membership: nothing hidden, the API's 403 decides.

**Note:** after a downgrade from Pro the API keeps the old records readable (doc 27), but the web no longer shows these pages, so the records are reachable again after an upgrade.

## 6. First time: a manager without a kurum

After sign-up a new manager has no kurum yet. The panel shows one choice instead of the menu:

```
Kurumunuzu ekleyin
Kurs yayınlamak için önce kurumunuzu oluşturun. Bir kurumun ekibine
katılacaksanız size gönderilen davet kodunu girin.

[Kurum oluştur]   [Davet kodum var]
```

"Davet kodum var" opens the code field (API doc 15: `POST /provider-invitations/accept`, the account email must match the invited one).

## 7. Phone app (for the mobile team)

Tab bar (owner decision 2026-12-13, iOS and Android; replaces Özet, Kurslar, Başvurular, Mesajlar, Kurum): **Kurs ara**, **Kurum paneli**, **Bildirimler**, **Profil**. **Kurum paneli** opens on Özet (what is waiting) with the list of the panel pages in the menu order of section 4: Kurslar, Öğrenciler, Aidat, Malzeme, Başvurular, Mesajlar, İstatistikler and **Kurum** (Bilgiler, Konumlar, Ekip, Üyelik, Ayarlar). Mesajlar has no tab of its own; the Kurum paneli tab shows a badge for what is waiting. **Bildirimler** is the same inbox as the bell on the web; **Profil** is the person's own account.

## 8. Maps (decided 2026-12-06)

Venue pins on Kurum › Konumlar and the public map use OpenStreetMap data, suggested through our server (API doc 15, doc 07). Map display:
- **Web:** MapLibre GL JS with the public **OpenFreeMap** basemap (decided 2026-12-11; free, no key, OpenStreetMap data, light and dark styles). No file to host and no per-load cost, but no SLA, and the visitor's browser contacts OpenFreeMap. A self-hosted Protomaps file on R2 is the fallback ([deploy-cloudflare.md](../deploy-cloudflare.md)).
- **iOS app:** Apple MapKit. **Android app:** Google Maps SDK.
- Every map shows "© OpenStreetMap contributors" (the web basemap is OSM data; MapLibre's attribution control also shows the OpenFreeMap credit).

## 9. Discounts and promotions

- **İndirim (course discount, built):** the kurum sets percent or amount off a course's price on Kurslar › course › Program ve ücret ([panel-courses.md](../tabs/panel-courses.md) section 3a). Users see it on search rows and the course page and can filter "İndirimli kurslar". Display only.

- **Kampanya (promotion):** sponsor deals for users (for example a brand's discount code), made by the Kursbul admin. They have nothing to do with kurums or courses and do not appear in the panel. See [../tabs/promotions.md](../tabs/promotions.md).

## 10. What was built, in order (UI steps in [../STATUS.md](../STATUS.md))

UI 3 (Kurum: create, Bilgiler, Konumlar with the map, Ekip, Ayarlar) → UI 4 (Kurslar) → UI 7 (Başvurular) → UI 8 (the course's Kurs alanı: announcements and events, Bildirimler) → UI 9 (Mesajlar) → UI 10 (Genel bakış, İstatistikler) → UI 12a to 12d (Öğrenciler, Yoklama, Aidat, Malzeme). **Üyelik** is a read-only page (built 2026-12-10); the plan is bought in the apps. Genel bakış shows only the sources that exist.
