# Tab: Kurs ara (course search)

**Used by:** [user side](../sides/user.md) (header, first item; phone tab "Ara", on the Kurum side "Kurs ara") and [provider side](../sides/provider.md) (header, so a kurum can look at other courses like anyone). Open without signing in. **UI step 6, built and browser-checked 2026-12-08.**

Route `/courses`; the course page `/courses/:id`; the provider page `/providers/:id`. API: doc 18 (search), doc 04 (rules), doc 14 (reference lists for the filters).

## 1. Layout

```
Kurs ara
[ Ne öğrenmek istersiniz?  voleybol, piyano...      ] [Ara]
Konum: [Kadıköy, İstanbul v]  Mesafe: [5 km v]          ( Liste | Harita )

Filtreler (left, 20rem)       Sonuçlar (24)                 [En yeni v]
 Tür: Spor Sanat Müzik ...    Kız Voleybol Okulu                           ♡
 Branş [arama]                Kadıköy Voleybol Kulübü
 Yaş [  ] / Sınıf [ ]         Kadıköy · 1,2 km
 Ders biçimi: Yüz yüze Online 8–12 yaş, Grup
              Grup Birebir    Salı, Perşembe 17:00–18:00
 Günler: Pzt ... Paz          (Yayında)          ~~1.200 TL~~ 1.080 TL / ay
 Ücret: aralık / ücretsiz     Piyano (birebir)                             ♡
 [ ] İndirimli kurslar        ...
 Erişilebilirlik ...
 [Filtreleri temizle]                                          ‹ 1 2 3 ›
```

- **Rows, not a grid.** Courses have no photo (owner, 2026-12-10). Each result sits on its own surface: the name (link to the course page), the kurum, then three small lines with an icon: place and distance, ages or grades and format, and, on its own lower line, days and times. Each line has a maximum width (`--w-meta`); a longer text ends in "…" and the whole text is the `title` (hover). The heart is bigger than a normal icon button. The status pill bottom left and the real price with its period bottom right (doc 18: the row shows the real price, sorting uses the monthly figure). The heart saves the course (signed in) or, signed out, opens the sign-in prompt.
- **Filters are in the address** (`?types=SPORTS&age=9`), so back works and a search can be shared. On phones they open in a full-width panel with "Sonuçları göster (24)".
- **Discounts (built):** a course with an active discount shows the old price struck through, the new price, and "%10 indirim" or "150 TL indirim" (plus "31 Ocak'a kadar" when it ends). The filter **"İndirimli kurslar"** shows only those (`discounted=true`). Price filters and price sorting use the discounted price. Word: **indirim**, never "kampanya".
- **Sports-only filters** (gender, para, tryout) appear only when Spor is chosen; **grade** only with Eğitim (doc 18 rules).
- Location: the profile's home district if signed in, else asked; "Konumumu kullan" asks the browser once.

## 2. Map view

Same filters, pins instead of rows (`GET /api/v1/courses/map`; count bubbles from `GET /api/v1/courses/map/clusters` when the view is wide, see section 5 "Map"). Only venues that show their exact address have a pin (doc 04) (the line about unaddressed and online courses under the map was removed 2026-12-11; the list shows them). Map display: MapLibre with the OpenFreeMap positron basemap, darkened with a CSS filter in dark mode (decided 2026-12-11, [provider.md](../sides/provider.md) section 8), "© OpenStreetMap contributors" in the corner. A pin opens a small box with the course name, provider and price; the box links to the course page.

## 3. States

- Loading: `SkeletonRows`. Error: `ErrorState` with "Tekrar dene".
- No result: "Bu filtrelerle kurs bulunamadı." with "Filtreleri temizle" and "Mesafeyi artır".
- Too many requests (429): the API's wait time in words.

## 4. Course page and provider page

- **Course page** (`GET /courses/{id}/public`, open to everyone, doc 04): name, provider (link), type and branch, format, ages or grades, schedule, period, price and fees, equipment, place (exact address or only the district), accessibility, nearby transit, capacity, health and tryout notes. With a discount the price block shows the old price struck through, the new price and the end date if any. Main action **Başvur** (users; managers see no apply button), plus the heart and "Mesaj gönder" on one row, with "Şikayet et" on the same row at the right end (section 6). Section titles sit above their boxes. **Program** starts with "Haftada 2 ders, toplam 3 saat", then the days. **Ekipman** is its own section after Ücret. The health line is only "Sağlık raporu gerekir. Kurum ile iletişime geçiniz." **Harita (2026-12-10):** in the right column below "Kurumun iletişim bilgileri", only for an in-person course that shows its exact address (`exactVenue` with a point); a course that shows only its district gets no map (privacy rule, doc 04). Nothing is drawn when the map code or the basemap style fails to load.
- **Provider page** (`GET /providers/{id}/public`): about, **Çalışma saatleri** (left column), locations, courses (published ones only, no "N yayında kurs" line). **The courses are the last card on the left** (owner, 2026-12-27): they have pages, so under them the other details were hard to find. Right column: contact, then the **map** of every location that shows its exact address (same rule). "Mesaj gönder" (with a paper-plane icon) is vertically in line with the title; "Şikayet et" is at the top right of the same row. Both pages use `components/map/VenueMap.vue` (read-only MapLibre, the same loader and basemap as the search map). **Directions and sharing (owner, 2026-12-28):** a click on a pin of these two pages, or the **Yol tarifi** link at the address, opens Google Maps with the way to that exact point in a new tab (`components/map/directions.ts`; not on the search map; not where only the district is shown). **Bağlantıyı kopyala** (`CopyLinkButton`) is under "Mesaj gönder"; the phone apps open their share sheet instead. Since 2026-12-29 a click on the pin does nothing; only "Yol tarifi" opens Google Maps.


## 5. As built (UI 6, 2026-12-08)

Where the plan was silent:

- **The address is the only state.** Keys equal the API parameter names, plus `view=map` and a 1-based `page`. Unknown keys, bad values and combinations the API would refuse (a radius without a point, a sort that needs a place or a text) are dropped when the address is read. Coordinates are rounded to 2 decimals (about 1 km).
- **Panel filters:** "Filtreleri temizle" in the panel keeps the text, the place and the sort. On an empty result "Tüm aramayı temizle" clears everything except the list or map choice. Sports-only filters and grade are dropped from the address when their type is not chosen.
- **Kurs türü ve branş (2026-12-09):** one list: the five course types, each opening to its branches. A type chip picks the whole type; branch chips pick only those branches, and that type's chip then shows "Spor (2)" unpressed. The API ANDs `types` with `branchIds`, so picking a whole type drops chosen branches (a whole type next to single branches cannot be asked for).
- **Ders biçimi (2026-12-10):** one group of four multi-select chips: Yüz yüze, Online, Grup, Birebir (`aria-pressed`; no "Fark etmez"). The first two are `deliveryModes=IN_PERSON,ONLINE`, the last two `lessonFormat=GROUP,ONE_TO_ONE` (comma lists, written in one fixed order; the API takes repeated or comma lists, doc 18). Nothing picked is no filter; both of a pair is both (the chips stay pressed). With a place and no mode picked the request adds `includeOnline=true`, so nothing picked really means every course. Online only (`deliveryModes=ONLINE`) replaces the place, as `online=true` did. An old link with `online=true|false` is still read (as ONLINE / IN_PERSON). The map never gets online only (400 `ONLINE_NOT_ON_MAP`).
- **Sort (2026-12-10):** no "Sırala" label, just the select (its accessible name is "Sırala"): Ücret: artan `PRICE`, Ücret: azalan `PRICE_DESC`, En yeni `NEWEST`, En eski `OLDEST`, Ad: A–Z `NAME_ASC`, Ad: Z–A `NAME_DESC`; En yakın (`DISTANCE`, needs a point) and En uygun (`RELEVANCE`, needs a text) join when they apply.
- **Place:** İlçe shows only after an il is chosen. No note about the location not being saved.
- **Yaş or Sınıf:** one at a time; while one has a value the other is disabled and greyed (no cursor in it), both ways; clearing it frees the other. A short note says why.
- **Saat:** Başlangıç – Bitiş on one row (the two fields share the width). Erişilebilirlik: the group is "Mekân erişilebilirliği"; no "Kaynaştırma" choice; "Fiziksel / hareket" has no parenthesis.
- The panel has no scroll area of its own: it grows with its content and scrolls with the page.
- **Home district default** applies only when the address is completely empty and the user has one.
- **Map (changed 2026-12-11):** the filters go to the map endpoints without place and sort. The visible area is rounded outwards. **Up to 1.5 by 2.0 degrees** (minus a 0.01 degree margin) the page asks `GET /courses/map` and draws pins (today's behaviour). **Wider** it asks `GET /courses/map/clusters` with the box and `Math.round(zoom)` and draws round count bubbles (var(--primary), button with the label "Bu bölgede 12 kurs, yakınlaştırın"); a bubble fits the map to its box (flies to its point at zoom 13 when the box is one point), and when the view is small enough pins load. **Opening the map with no place chosen** asks for the clusters of everywhere (zoom 5, no box) once and fits the map to all of them (padding, at most zoom 13); with no courses the Turkey view stays and the line under the map says there are none. A place chosen (city, district or point) keeps the pins, and the map fits once to the pins when they sit in a small part of the view. The count line is "N konumda M kurs" in both modes (the bubbles use the venue count). Pins are a teardrop in the app blue with the course count in the head (a single course: a white dot); the box above it is unchanged. The messages "choose a place or zoom in" are gone. Panning does not move the address. When the map code or the basemap style fails to load, a calm note and a link to the list replace the map; the list of pinned courses (at most 60) under the map is the keyboard route.
- **Heart:** states are save, sign in (a button that opens the sign-in prompt; Giriş yap returns to the same page), verify (an unverified user goes to verify-email), none (managers) and wait. Saved ids are held in memory only, per account.
- **Tracking beacons** (anonymous, fire and forget, nothing stored): `apply-start` when **Başvur** is pressed; `contact-tap` when the phone or email on the course page is tapped. There is no beacon on the provider page (beacons are per course).
- **Return path:** `?redirect=` on sign-in is checked by `safeReturnPath` (same-site paths only); kept for sign-in and social sign-in, not for register or verify.
- **Discount dates** read "31 Ocak'a kadar" (Turkish dative month table).

Not built: category and sub-branch filters have no controls (the address and API layer accept `categoryIds` and `subBranchIds`; branch search is built); a beacon on the provider page.

## 6. Messages and reports on the public pages (UI 9)
- **Mesaj gönder** (secondary button, `MessageEntry`) in the header actions of the course page (next to Başvur and the heart) and of the kurum page. It opens `/messages/new?providerId=…&courseId=…` (the course id only on the course page). Verified USER: a link; signed out: a button that opens the sign-in prompt (Giriş yap comes back to the new message); unverified: to the verification page; a kurum account sees none.
- **Sign-in prompt** (`SignInPrompt`, owner 2026-12-13): a signed-out visitor who presses the heart, Başvur or Mesaj gönder (search rows, course page, kurum page) gets a small dialog titled "Giriş yapın" saying what needs an account ("Bu kursu kaydetmek için giriş yapmanız gerekiyor.", "Bu kursa başvurmak için giriş yapmanız gerekiyor.", "Mesaj göndermek için giriş yapmanız gerekiyor.") with **Giriş yap** (to sign-in, then back to the same action) and **Vazgeç** (stays). Esc and a click outside also close it. Şikayet et is not shown signed out. The same dialog and words are used on Android and iOS.
- **Şikayet et** (design pass 1, 2026-12-18): a soft red button with the red flag icon and the words (`.btn.flag`), beside Mesaj gönder in one row of equal buttons, on the course page's Decision card and the kurum page's card. Only for a signed-in account with a verified email; opens the shared report dialog. In a chat message the flag stays a bare icon. (Before: (web round 2: an icon-only flag button on a `--surface` background, no border, as tall as the buttons beside it; the words are its `title` and `aria-label`; `ReportLink`) at the very end of the course page (target COURSE) and of the kurum page (target PROVIDER): opens the shared report dialog; after sending, "Şikayetiniz alındı…" shows at the top and focus moves there. Only for a signed-in account with a verified email; signed out sees none.)

**Review fixes (2026-12-12):** the pager is always shown (`< 1 >`, arrows disabled at the ends; the page size stays a named value, the API takes `size` 1 to 50). The filter panel has one "Temizle" (the chip-row "Tüm filtreleri temizle" is gone). **Course page:** the name, then on the right of the same row Başvur and Mesaj gönder (same height, Mesaj gönder soft green, `.btn.contact`), the heart is an icon right after the name (named Kaydet / Kaydedildi, `aria-pressed`), Şikayet et at the end of the row; the provider name is under the row. **"Yakındaki toplu taşıma"** sits in the right column directly under the map (it no longer belongs to "Yer"); each stop is an icon of its mode (metro, tram, bus, train, ferry, other; named for screen readers), the name and the distance on the right. **Kurum page:** the name and "Mesaj gönder" (soft green) share one line, the button at the right end (wrapping under the name on a narrow screen); the Kurslar list is in the main column, the same width as Konumlar.

**Design pass 1 (2026-12-18).** The course page opens with the **Decision card**: the price with the heart (a square icon button on the same row), the days and times, the place, who it is for, **Başvur** (full width), **Mesaj gönder + Şikayet et** side by side, then the kurum's contact (phone and e-mail taps are still counted); sticky on the right from 960px, first on phones, where a bottom bar holds the price and Başvur. Below it: description (no box), Program + Ücret + Ekipman on one surface, Bilgiler as a compact grid, Yer (address, map, nearby transit, venue photos), and "Gelmeden önce bilmeniz gerekenler" with Erişilebilirlik and Sağlık ve seçme side by side. Kurs ara: every filter group is a closed line showing its current choice ("Fark etmez" when unset) and opens in place; the filters have no box; the filters that are set are removable chips above the results; a result row is one link with the price in its own column; the count reads "Sonuçlar (5 kurs)". Filter behaviour, URL sync, map / list and pager are unchanged.
