# Tab: Kurs ara (course search)

**Used by:** [user side](../sides/user.md) (header, first item; phone tab "Keşfet") and [provider side](../sides/provider.md) (header, so a kurum can look at other courses like anyone). Open without signing in. **UI step 6.**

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

- **Course page** (`GET /courses/{id}/public`, open to everyone, doc 04): name, provider (link), type and branch, format, ages or grades, schedule, period, price and fees, equipment, place (exact address or only the district), accessibility, nearby transit, capacity, health and tryout notes. With a discount the price block shows the old price struck through, the new price and the end date if any. Main action **Başvur** (users; managers see no apply button), plus the heart and "Mesaj gönder" after an application exists.
- **Provider page** (`GET /providers/{id}/public`): about, locations, courses.

