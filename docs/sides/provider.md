# Provider side: the Kurum paneli (web)

Written 2026-12-06 from the owner's decisions of the same day. **Not built yet** beyond the frame (menu, routes, placeholders). This is the detailed plan: what the panel is for, how it is laid out, how every page looks, and which API call each page uses. Each tab has its own page in [../tabs/](../tabs/); the user side is in [user.md](user.md), the admin side in [../admin-panel.md](../admin-panel.md). Design rules: [../../DESIGN.md](../../DESIGN.md).

## 1. Who it is for and what it must do

A **provider manager** (`PROVIDER_MANAGER`) runs one kurum: a sports club, a music school, an art atelier, a private tutor. Most are small; many are one person doing everything between lessons, often on a laptop at a reception desk, sometimes late in the evening. The panel's job, in order:

1. **Answer people:** new applications and messages must never be missed.
2. **Keep courses right:** schedule, price and places are what parents read.
3. **Look after the kurum:** its page, addresses, team and plan, changed rarely.

So the panel opens on what is waiting, not on numbers, and the rarely used things sit together under **Kurum**.

**One rule decides where things go (owner, 2026-12-06):** everything the kurum adds, edits or deletes is inside the panel. Outside it there are only **Kurs ara** (look at other courses like anyone) and **Profilim** (the person's own account), both in the shared site header.

## 2. Frame

```
┌──────────────────────────────── 960px ────────────────────────────────┐
│ kursbul Kurumlar   Kurs ara  Kurum paneli   TR EN   (o) Hesap v       │  shared SiteHeader
│         için                                                          │
├───────────────┬───────────────────────────────────────────────────────┤
│ Demo · Kadıköy│  Page title                         [main action]     │
│ Voleybol Kulübü│  one line saying what this page is for (optional)    │
│               │                                                       │
│ Genel bakış   │  page content, max 680px for text, tables may use    │
│ Kurslar     3 │  the full content width                              │
│ Başvurular  5 │                                                       │
│ Mesajlar    2 │                                                       │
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
- **Side menu (15rem):** the kurum's name on top (a switcher if the person ever manages more than one; today `UNIQUE(account_id)` makes it one). Then the six items. The **Kurum** pages show under it only while one of them is open.
- **Counts** sit at the right end of a menu line, as a plain number in the primary colour: new applications on Başvurular, unread threads on Mesajlar, drafts on Kurslar. No red bubbles: a number is enough and stays calm.
- **Content:** page title (h1, `--fs-title`) on the left, the page's one main action on the right of the same line. Under 900px the menu becomes wrapping rows above the content (today's behaviour); the phone app has its own tab bar (section 7).

## 3. Design plan

Kursbul's system is already decided (DESIGN.md): cobalt `--primary`, Alegreya Sans at 18px, 4px corners, light and dark following the device, the 960px frame. The panel adds no new colours or fonts. What makes it feel like Kursbul and not a template is **how little it shows at once**: the panel is a reception desk, not a cockpit.

### 3.1 Principles
1. **Waiting things first.** The first screen lists what needs an answer, in words ("3 yeni başvuru"), each a link. No dashboard of big numbers on the first screen: numbers live in İstatistikler.
2. **Rows, not cards.** Lists are full-width rows separated by one hairline (`--line`), like a register book. No grid of rounded cards, no shadows.
3. **Status is a word with a small mark, not a pill.** "Yayında", "Taslak", "Arşivde", "Bekliyor", "Kabul edildi", shown with `StatusText` (a 0.5em square in the status colour + the word). The colour never carries meaning alone.
4. **One main button per page**, top right ("Kurs ekle", "Konum ekle", "Davet gönder"). Everything else is a quiet button or a link.
5. **Forms are one column, 560px**, in sections with an h2 each. Long forms (a course) keep a save bar at the bottom of the window while there are unsaved changes: "Kaydedilmemiş değişiklikler var · [Vazgeç] [Kaydet]".
6. **Empty pages invite the next step** in one sentence and one button, never "Nothing here yet".
7. **Motion only answers an action:** a row that changed status fades its new status in (120ms), a saved form shows its message at the top. Nothing moves on page load. `prefers-reduced-motion` turns even that off.

### 3.2 Parts (existing, `DESIGN.md` section 8, plus three new)
- Existing: `PageMessage` (messages at the top of the page, no toasts), `StatusText`, `EmptyState`, `ErrorState`, `SkeletonRows`, `ConfirmDialog`, `FormField`, `PagerNav`, `NavLink`.
- **New `DataRows`:** a list of rows with a header line (column names in `--fs-small`, `--muted`, sentence case, not capitals). The first column is the link. On phones the columns fold under the first one.
- **New `FilterBar`:** a row of links that set the query (`?status=SUBMITTED`), each with its count: "Tümü 24 · Yeni 5 · İnceleniyor 3 · Kabul 14 · Ret 2". The current one is underlined in the primary colour. Filters are links, so back and forward work and a filtered list can be shared with a colleague.
- **New `PageTabs`:** the tabs across the top of a course page; underlined current tab, each a real route (`/panel/courses/:id/applications`).

### 3.3 Words
Turkish uses "siz". Buttons are short commands ("Kaydet", "Yayınla", "Kabul et"). The provider *receives*: "Başvurular", never "Başvurularım". Errors say what happened and what to do; they come from the API's `code`, never its message.

## 4. Pages

| Menu | Route | Tab page | Main action |
|---|---|---|---|
| Genel bakış | `/panel` | [panel-overview.md](../tabs/panel-overview.md) | – |
| Kurslar | `/panel/courses`, one course `/panel/courses/:id/...` | [panel-courses.md](../tabs/panel-courses.md) | Kurs ekle |
| Başvurular | `/panel/applications` | [panel-applications.md](../tabs/panel-applications.md) | – |
| Mesajlar | `/panel/messages` | [messages.md](../tabs/messages.md) (provider section) | – |
| İstatistikler | `/panel/stats` | [panel-stats.md](../tabs/panel-stats.md) | Dışa aktar (later) |
| Kurum › Bilgiler | `/panel/provider` | [panel-provider.md](../tabs/panel-provider.md) | Kaydet |
| Kurum › Konumlar | `/panel/provider/locations` | same page, section 2 | Konum ekle |
| Kurum › Ekip | `/panel/provider/team` | same page, section 3 | Davet gönder |
| Kurum › Üyelik | `/panel/provider/membership` | same page, section 4 | – |
| Kurum › Ayarlar | `/panel/provider/settings` | same page, section 5 | – |
| (first time) | `/panel/new` | [panel-provider.md](../tabs/panel-provider.md) section 0 | Kurum oluştur |

Also outside the menu: **Kurs ara** ([course-search.md](../tabs/course-search.md)) and **Profilim** ([profile.md](../tabs/profile.md)), shared with the user side.

## 5. Who can do what

| | Owner (`OWNER`) | Staff (`STAFF`) |
|---|---|---|
| Genel bakış, Kurslar, Başvurular, Mesajlar, İstatistikler | everything | everything |
| Kurum › Bilgiler, Konumlar | edit | read only |
| Kurum › Ekip | invite, change roles, remove | read only |
| Kurum › Üyelik | buy, change | read only |
| Kurum › Ayarlar (delete the kurum) | yes | hidden |

The API decides (403 `FORBIDDEN`); the UI only hides what would fail. Read-only pages show the values as text, without empty form fields.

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

Tab bar: **Özet, Kurslar, Başvurular, Mesajlar, Kurum**. The Kurum tab is a list of its pages (Bilgiler, Konumlar, Ekip, Üyelik, Ayarlar) plus **İstatistikler**, so the bar keeps five tabs. Profilim is reached from the avatar on the Özet screen. Kurs ara is reached from the search icon on the Özet screen.

## 8. Maps (decided 2026-12-06)

Venue pins on Kurum › Konumlar and the public map use OpenStreetMap data, suggested through our server (API doc 15, doc 07). Map display:
- **Web:** MapLibre GL JS with an OpenStreetMap basemap **hosted on our own Cloudflare R2** (Protomaps file), so no visitor data goes to a map company and there is no per-load cost. New dependency: checked with OSV and approved by the owner before it is added.
- **iOS app:** Apple MapKit. **Android app:** Google Maps SDK.
- Every map shows "© OpenStreetMap contributors" (the web basemap is OSM data).

## 9. Promotions (planned, not certain)

Kursbul may arrange discounts for people who come through the app. If a course has an active promotion, its page in the panel shows it under **Kurslar › course › Bilgiler** as read-only text ("Kursbul kullanıcılarına %10 indirim, 31 Ocak'a kadar"). Promotions are made by the Kursbul admin with the provider's agreement, not by the provider. API structure: `kursbul-api/docs/28-promotions.md`.

## 10. Build order (UI steps in [../STATUS.md](../STATUS.md))

UI 3 (Kurum: create, Bilgiler, Konumlar with the map, Ekip, Ayarlar) → UI 4 (Kurslar) → UI 7 (Başvurular) → UI 8 (the course's Kurs alanı: announcements and events) → UI 9 (Mesajlar) → UI 10 (İstatistikler). Üyelik comes with the store work. Genel bakış grows with each step: it shows only the sources that exist.
