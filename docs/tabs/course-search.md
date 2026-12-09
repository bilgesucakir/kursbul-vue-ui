# Tab: Kurs ara (course search)

**Used by:** [user side](../sides/user.md) (header, first item; phone tab "Keşfet") and [provider side](../sides/provider.md) (header, so a kurum can look at other courses like anyone). Open without signing in. **UI step 6, built and browser-checked 2026-12-08.**

Route `/courses`; the course page `/courses/:id`; the provider page `/providers/:id`. API: doc 18 (search), doc 04 (rules), doc 14 (reference lists for the filters).

## 1. Layout

```
Kurs ara
[ Ne öğrenmek istersiniz?  voleybol, piyano...      ] [Ara]
Konum: [Kadıköy, İstanbul v]  Mesafe: [5 km v]          ( Liste | Harita )

Filtreler (left, 15rem)       Sonuçlar (24)                 Sırala: [Yakınlık v]
 Tür: Spor Sanat Müzik ...    ─────────────────────────────────────────────────
 Branş [arama]                 Kız Voleybol Okulu                          ♡
 Yaş [  ] / Sınıf [ ]          Demo · Kadıköy Voleybol Kulübü · 1,2 km
 Ders şekli: Grup / Birebir    Grup · 8–12 yaş · Salı, Perşembe 17:00
 Günler: Pzt ... Paz           ~~1.200 TL~~ 1.080 TL / ay  %10 indirim
 Ücret: aralık / ücretsiz     ─────────────────────────────────────────────────
 [ ] İndirimli kurslar
 Erişilebilirlik ...           ...
 [Filtreleri temizle]                                          ‹ 1 2 3 ›
```

- **Rows, not cards.** Each result is a row: name (link to the course page), provider and distance, format and ages or grades, days and times, the real price with its period (doc 18: the card shows the real price, sorting uses the monthly figure). The heart saves the course (signed in) or leads to sign-in.
- **Filters are in the address** (`?types=SPORTS&age=9`), so back works and a search can be shared. On phones they open in a full-width panel with "Sonuçları göster (24)".
- **Discounts (planned):** a course with an active discount shows the old price struck through, the new price, and "%10 indirim" or "150 TL indirim" (plus "31 Ocak'a kadar" when it ends). The filter **"İndirimli kurslar"** shows only those (`discounted=true`). Price filters and price sorting use the discounted price. Word: **indirim**, never "kampanya".
- **Sports-only filters** (gender, para, tryout) appear only when Spor is chosen; **grade** only with Eğitim (doc 18 rules).
- Location: the profile's home district if signed in, else asked; "Konumumu kullan" asks the browser once.

## 2. Map view

Same filters, pins instead of rows (`GET /api/v1/courses/map`). Only venues that show their exact address have a pin (doc 04); a line under the map says "Adresini göstermeyen ve çevrimiçi kurslar listede." with a link back to the list. Map display: MapLibre with our own OpenStreetMap basemap on R2 (decided 2026-12-06, [provider.md](../sides/provider.md) section 8), "© OpenStreetMap contributors" in the corner. A pin opens a small box with the course name, provider and price; the box links to the course page.

## 3. States

- Loading: `SkeletonRows`. Error: `ErrorState` with "Tekrar dene".
- No result: "Bu filtrelerle kurs bulunamadı." with "Filtreleri temizle" and "Mesafeyi artır".
- Too many requests (429): the API's wait time in words.

## 4. Course page and provider page

- **Course page** (`GET /courses/{id}/public`, open to everyone, doc 04): name, provider (link), type and branch, format, ages or grades, schedule, period, price and fees, equipment, place (exact address or only the district), accessibility, nearby transit, capacity, health and tryout notes. With a discount the price block shows the old price struck through, the new price and the end date if any. Main action **Başvur** (users; managers see no apply button), plus the heart, "Mesaj gönder" and, at the end of the page, "Şikayet et" (section 6).
- **Provider page** (`GET /providers/{id}/public`): about, locations, courses.


## 5. As built (UI 6, 2026-12-08)

Where the plan was silent:

- **The address is the only state.** Keys equal the API parameter names, plus `view=map` and a 1-based `page`. Unknown keys, bad values and combinations the API would refuse (a radius without a point, a sort that needs a place or a text) are dropped when the address is read. Coordinates are rounded to 2 decimals (about 1 km).
- **Panel filters:** "Filtreleri temizle" in the panel keeps the text, the place and the sort. On an empty result "Tüm aramayı temizle" clears everything except the list or map choice. Sports-only filters and grade are dropped from the address when their type is not chosen.
- **Kurs türü ve branş (2026-12-09):** one list: the five course types, each opening to its branches. A type chip picks the whole type; branch chips pick only those branches, and that type's chip then shows "Spor (2)" unpressed. The API ANDs `types` with `branchIds`, so picking a whole type drops chosen branches (a whole type next to single branches cannot be asked for).
- **Yüz yüze ya da çevrimiçi (2026-12-09):** Fark etmez / Yüz yüze / Çevrimiçi. Çevrimiçi is `online=true`, Yüz yüze `online=false` (API doc 18), Fark etmez with a place sends `includeOnline=true`. A place without `includeOnline` already leaves online courses out, so it shows as Yüz yüze.
- **Yaş or Sınıf:** one at a time; the other field is disabled with a short note.
- The panel has no scroll area of its own: it grows with its content and scrolls with the page.
- **Home district default** applies only when the address is completely empty and the user has one.
- **Map:** the filters go to the map endpoint without place and sort; the visible area is the area (bounds rounded outwards, a 0.01 degree margin under the API's 1.5 by 2.0 degree limit; larger areas are not requested and the page says to choose a place or zoom in). The first view comes from the point, the district centroid, the middle of the city's districts, or all of Turkey. Panning does not move the address. Without the basemap address, or when the map code fails to load, a calm note and a link to the list replace the map; the list of pinned courses (at most 60) under the map is the keyboard route.
- **Heart:** states are save, sign in (a link that returns to the same page), verify (an unverified user goes to verify-email), none (managers) and wait. Saved ids are held in memory only, per account.
- **Tracking beacons** (anonymous, fire and forget, nothing stored): `apply-start` when **Başvur** is pressed; `contact-tap` when the phone or email on the course page is tapped. There is no beacon on the provider page (beacons are per course).
- **Return path:** `?redirect=` on sign-in is checked by `safeReturnPath` (same-site paths only); kept for sign-in and social sign-in, not for register or verify. `/courses/:id/apply` is a placeholder until UI 7.
- **Discount dates** read "31 Ocak'a kadar" (Turkish dative month table).

Not built: category and sub-branch filters have no controls (the address and API layer accept `categoryIds` and `subBranchIds`; branch search is built); a beacon on the provider page.

## 6. Messages and reports on the public pages (UI 9)
- **Mesaj gönder** (secondary button, `MessageEntry`) in the header actions of the course page (next to Başvur and the heart) and of the kurum page. It opens `/messages/new?providerId=…&courseId=…` (the course id only on the course page). Verified USER: a link; signed out: a link to sign-in that comes back to the new message; unverified: to the verification page; a kurum account sees none.
- **Şikayet et** (quiet small button, `ReportLink`) at the very end of the course page (target COURSE) and of the kurum page (target PROVIDER): opens the shared report dialog; after sending, "Şikayetiniz alındı…" shows at the top and focus moves there. Only for a signed-in account with a verified email; signed out sees none.
