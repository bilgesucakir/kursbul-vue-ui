# User side (web)

Written 2026-12-06. A **user** (`USER`) is a parent or an adult learner: they look for courses, apply (for themselves or for a child), follow the courses they are in and talk to the kurum. The provider side is in [provider.md](provider.md), the admin side in [../admin-panel.md](../admin-panel.md). Design rules: [../../DESIGN.md](../../DESIGN.md).

## 1. Frame

The public frame: the shared `SiteHeader`, the page in the 1200px frame, the footer.

```
kursbul        Kurs ara  Kurslarım  Başvurularım  Mesajlar   (bell)  TR EN  (o) Hesap v
                                                                         Profilim
                                                                         Kaydettiklerim
                                                                         Çıkış yap
```

- **Bell:** a bell with the unread count sits in the header (outside the folded menu on phones) and opens `/notifications`; see [notifications.md](../tabs/notifications.md). The email switches are under Profilim › Bildirimler (`/account/notifications`).
- **Not signed in:** Kurs ara, then "Giriş yap" and "Kayıt ol". Search, course pages and provider pages are open to everyone (API doc 04).
- The words follow the side: the user *applies*, so "Başvurularım" and "Kurslarım".
- Pages marked `meta.userOnly` send a provider manager to the panel instead.

## 2. Tabs

| Where | Route | Tab page | Notes |
|---|---|---|---|
| Header | `/courses` | [course-search.md](../tabs/course-search.md) | list and map, open to everyone; **shared with the provider side** |
| Header | `/my-courses` | [my-courses.md](../tabs/my-courses.md) | courses the person (or their child) is accepted to, with each course's Kurs alanı |
| Header | `/applications` | [my-applications.md](../tabs/my-applications.md) | every application and its status |
| Header | `/messages` | [messages.md](../tabs/messages.md) (user section) | **shared page with a provider section** |
| Hesap menu | `/account` | [profile.md](../tabs/profile.md) | the person's own account; **shared with the provider side** |
| Header (bell) | `/notifications` | [notifications.md](../tabs/notifications.md) | in-app inbox; **shared page with the provider side** |
| Hesap menu | `/saved` | [saved.md](../tabs/saved.md) | courses saved with the heart |
| (not built) | `/promotions` | [promotions.md](../tabs/promotions.md) | sponsor deals for Kursbul users (planned, not certain; no route yet) |

The course page (`/courses/:id`) and the provider page are not tabs; they are described in [course-search.md](../tabs/course-search.md) section 4.

## 3. Phone app (for the mobile team)

Tab bar (owner decision 2026-12-13, iOS and Android): **Ara** (search), **Kurslarım**, **Başvurularım**, **Mesajlar**, **Profil**. Kaydettiklerim and Kampanyalar are inside Profil. There is no Bildirimler tab: the inbox opens from a bell with the unread count in the navigation bar of Ara and Kurslarım.

## 4. Maps and promotions

- Maps: [provider.md](provider.md) section 8 (web MapLibre with the OpenFreeMap basemap, iOS MapKit, Android Google Maps).
- Applying (`/courses/:id/apply`), Başvurularım and one application are built (UI 7, built and browser-checked 2026-12-08) See [my-applications.md](../tabs/my-applications.md).
- Search, course pages, provider pages and Kaydettiklerim are built (UI 6, built and browser-checked 2026-12-08).
- Course discounts (İndirim, built): set by the kurum; the old price struck through on search rows and the course page, and an "İndirimli kurslar" filter. See [course-search.md](../tabs/course-search.md).
- Promotions (planned, not certain): sponsor deals with a code to copy, on their own page. See [promotions.md](../tabs/promotions.md).
