# Tab: Kurum (the kurum itself)

**Used by:** [provider side](../sides/provider.md) only (panel menu; phone tab "Kurum"). Five pages, shown under "Kurum" in the menu while one is open. **Owners and staff both edit Bilgiler and Konumlar**; Ekip and Üyelik are owner only, Ayarlar is hidden from staff (provider.md section 5). **UI step 3** (Üyelik with the store work).

API: doc 15 (providers, locations, members, invitations, deletion), doc 27 (membership), doc 25 (images), doc 02 (fields and rules).

## 0. Creating the kurum (`/panel/new`)

Shown when the manager has no kurum (provider.md section 6). A short form: kurum type (Kulüp, Okul / kurs merkezi, Belediye, Bireysel eğitmen), name, city and district, then **Kurum oluştur** (`POST /providers`). The rest is filled in on Bilgiler afterwards; the page then shows "Kurumunuz oluşturuldu. Şimdi bilgilerinizi tamamlayın." **Davet kodum var** joins an existing kurum instead (`POST /provider-invitations/accept`).

> **Build differences (UI 3, 2026-12-07):** (1) The create form asks type, name and **phone or email** instead of city and district: the API has no city or district on a kurum and refuses a kurum without a contact (`CONTACT_REQUIRED`); places are the locations. (2) "Founded" is left out: the API has no such field. (3) "Davet kodum var" exists only on `/panel/new`; a manager who already has a kurum is redirected to `/panel`. (4) Ekip for staff is a short note (the member list is owner only in the API), Ayarlar is hidden from staff. (5) The `LOCATION_IN_USE` message cannot name the courses: the API's error has no course list. (6) Transit stop suggestions work on a **saved** location with a pin, so a new location stays open after the first save. (7) Accessibility questions are Evet / Hayır only (the API requires true or false; "don't know" cannot be saved). (8) Roles are written "Kurum yöneticisi" / "Kurum çalışanı".

## 1. Bilgiler (`/panel/provider`)

`GET` / `PUT /providers/{id}` (full replace with `version`). One column, sections with an h2:
- **Kurum:** type, name, about, founded, active athlete count (clubs).
- **Logo fills a square (owner 2026-12-23):** the API cuts a new logo to the square around its centre (API doc 25), and the preview here fills its square (`object-fit: cover`), as everywhere a logo shows: no empty sides.
- **Görseller:** the logo only (doc 25 upload flow), with "Değiştir" and "Kaldır". There is **no cover photo** (kapak fotoğrafı): removed 2026-12-13 by owner decision, since it was never shown anywhere; the API no longer has the cover routes or the `cover` field.
- **İletişim:** phone, email, website, social links (Instagram, Facebook, X, YouTube, TikTok, LinkedIn, other). The form says that **phone and email are shown publicly** on the kurum and course pages (doc 15).
- **Kilit kişiler** (clubs and schools): up to 20 people with title and contact.
- **Engelli bireylerle çalışma:** yes / no, approach, types.
- **E-posta:** monthly summary email on / off.
- **Hizmet bölgeleri** (individual tutors who visit homes): districts (`PUT .../service-areas`).

"Kurum sayfanızı görün" (the public page, new tab, with the external icon) sits on the title row, right aligned. There is one "Kaydet", at the bottom. The form has no "Kurum" sub-title and no "Diğer bağlantı" field (an existing API value is kept and sent back unchanged). The age range is two boxes with an en dash between them. Under each picture: Ekle (or Değiştir / Kaldır) with the format hint ("JPEG veya PNG, en çok 10 MB.") on the same row. The contact note has an info icon and says "En az biri zorunludur."


### 1a. Çalışma saatleri picker (owner decision 2026-12-07, **built 2026-12-07**)

Was a free text field. It is now **7 days + a holiday flag** (API doc 15 "Working hours"; `workingHours` in the kurum request and answer):

```
Çalışma saatleri
  Henüz eklenmedi                  [Çalışma saatlerini ekle]      (until hours exist)

Günler:  (•) Hafta içi   ( ) Hafta sonu   ( ) Her gün   ( ) Özel seçim
  Pazartesi–Cuma   Açılış saati [08:00]   Kapanış saati [17:00]
Özel seçim: 7 rows, each  Pazartesi  [x] Açık  [08:00] – [17:00]   or   Cumartesi  [ ] Açık  Kapalı
[x] Resmi tatillerde kapalıyız
Kurum sayfanızda şöyle görünür:  Hafta içi 08:00–17:00 / Hafta sonu kapalı / Resmi tatillerde kapalı
Ek not (isteğe bağlı): [ Arife günleri 13:00’e kadar ]
```

- Hafta içi / Hafta sonu / Her gün: one range fills those days. Özel seçim: every day with its own tick and range (an unticked day is "Kapalı"). One time range per day; closing time after opening time.
- Examples it covers: "hafta içi her gün 8–17" (Hafta içi), "Pzt–Salı 10–16, Çrş–Cuma 12–18, Cumartesi 8–12" (Özel seçim), "her gün 12–18, resmi tatiller hariç" (Her gün, holiday tick on).
- The old free text is now the optional **Ek not** under the picker (still at most 300).

**Built** (`WorkingHoursPicker.vue`, rules in `src/panel/workingHours.ts`, used on `ProviderInfoView`). Decisions where this page was silent:
1. **The mode is never stored.** The API only has the 7 days. When hours are loaded the mode is detected: Hafta içi = Mon–Fri open with one shared range and Sat–Sun closed; Hafta sonu the other way round; Her gün = all 7 open with one range; anything else is Özel seçim (also "all closed"). A Özel seçim that happens to look like a shortcut is shown as the shortcut after the next load.
2. **No hours yet:** the page says "Henüz eklenmedi" and offers "Çalışma saatlerini ekle", which opens Hafta içi 09:00–18:00 with the holiday tick on. Until it is pressed the PUT leaves `workingHours` out, so the stored hours are kept (API rule). Once saved, the hours can only be changed (the API has no clearing for the owner); there is no clear button. Before the first save a quiet "Vazgeç" takes the picker back to "Henüz eklenmedi".
3. **Switching modes:** shortcut to Özel seçim keeps the values (the days are written out); Özel seçim to a shortcut takes the first open day's range, or 09:00–18:00 when no day is open; shortcut to shortcut keeps the range. A closed day keeps its times in the form, so ticking it again brings them back; they are not sent.
4. **Checks:** an open day needs both times and closing after opening (the shortcut range is checked the same way). "At least one open day" is not a rule: the shortcuts always have open days, and Özel seçim with every day closed is allowed (the API allows it). Errors sit under the field (shortcut) or under the row of the day (Özel seçim), the same pattern as the course schedule. `WORKING_HOURS_INVALID` (400) is shown with our own text under the picker.
5. **Holiday wording:** "Resmi tatillerde kapalıyız" for the tick (the kurum speaking); the summary says "Resmi tatillerde kapalı" or, when unticked, "Resmi tatillerde açık".
6. **Summary text** (`hoursSummary`, shown under the picker, with the heading "Kurum sayfanızda şöyle görünür" above its box, not inside it; the public kurum page is UI 6 and can reuse it): one line for each run of days with the same range, then the holiday line. Run names: Hafta içi (exactly Mon–Fri), Hafta sonu (exactly Sat–Sun), Her gün (all 7), a single day by its full name (Cumartesi), otherwise short names with an en dash (Pzt–Sal, Çar–Cum). Closed runs read "Pazar kapalı". Lines are shown on separate lines, or joined with ", " by `hoursSummaryText` (not the "·" of the old sketch). Short names: Pzt Sal Çar Per Cum Cmt Paz (the owner's "Çrş" was normalised to the usual "Çar").
7. **No unsaved-changes bar on this page yet:** Bilgiler has the Kaydet button (at the bottom only) but not the sticky "Kaydedilmemiş değişiklikler var / Vazgeç / Kaydet" bar of the course page. The hours are part of the form, the PUT and the `version` handling (the saved answer refills the form, the next save uses the new version). `hoursSnapshot` is ready for such a bar.

## 2. Konumlar (`/panel/provider/locations`)

```
Konumlar                                                 [Konum ekle]
Kadıköy spor salonu       Ana konum · Caferağa, Kadıköy · haritada   Düzenle
Moda havuzu               Moda, Kadıköy · adres gizli                Düzenle
```

**Location form** (doc 02 "Venue form flow"):
1. Name (optional), district and **mahalle** (required), street address (optional).
2. **"Haritada bul"** suggests a pin from the address (`POST .../locations/geocode`); the map (MapLibre, OpenFreeMap basemap) shows it and the pin can be **dragged**. Nothing is saved until "Kaydet". No result: the map centres on the district and the person places the pin. One suggestion gives no message; several give a short line and a dropdown. The coordinates read as plain numbers ("41.01303, 28.98090") on the row of "Pini kaldır", right aligned. No own "© OpenStreetMap contributors" line under any map (the owner's decision; MapLibre's attribution control stays). "Kaydet" is the last thing on the form, below "Yakındaki toplu taşıma"; there is no "Vazgeç".
3. **"Tam adresi göster"** switch: only with a pin (`COORDINATES_REQUIRED`). Only these venues are on the public map; the form says so.
4. **Erişilebilirlik:** each question yes / no / don't know, plus a free note.
5. **Yakındaki toplu taşıma:** "Durak öner" reads the stops from the map tiles the location map already loaded (OpenFreeMap, OpenMapTiles layer `poi`: class `bus`, `railway` with subclass station / halt / tram_stop / subway, `ferry_terminal`; `MapPicker.stopsAround`, helpers in `components/map/nearbyStops.ts`), within 800 m of the pin, nearest first, at most 20, same name and mode shown once. No request to the API (the API's suggestions route is no longer used) and no line numbers. Ticked stops are saved one by one (`POST .../transit-stops`, source `OSM`, no lines, wheelchair unknown); a stop with the same name and mode as a saved one is marked "Zaten kayıtlı". No pin: "Durak önermek için önce haritada pini yerleştirin."; map failed: "Harita yüklenemediği için durak önerilemiyor. …". "© OpenStreetMap contributors" shows under the list while it is shown.
6. "Ana konum" (at most one).

Delete: `ConfirmDialog`. A venue used by a course that is not archived can't be deleted (409 `LOCATION_IN_USE`); the page says so with the course names. Archived courses don't block it.

## 3. Ekip (`/panel/provider/team`)

```
Ekip                                                  [Davet gönder]
Başlangıç planında 1, Profesyonel planda 10 ekip üyesi olabilir. (1 / 10)
Elif Kaya                Kurum yöneticisi
Mert Demir               Kurum çalışanı                  Rolü değiştir · Çıkar
Bekleyen davetler
ayse@ornek.com           Kurum çalışanı · 3 gün içinde sona eriyor     Geri al
```

- **Davet gönder:** email and role (Kurum yöneticisi / Kurum çalışanı (EN: Provider manager / Provider staff); API OWNER / STAFF). The person gets a code by email, valid 7 days; they need a verified kurum account with the same email (doc 15). The plan limit is shown before inviting, not only as an error. The limit counts team members of both roles plus open invitations, so it is worded "ekip üyesi" (EN team members), ; the list has no heading and the page has no "until launch" note. The role is a dropdown and "Davet gönder" is a small button with the send icon; pending invitations line up with the members.
- Removing a member or changing a role: `ConfirmDialog`. The last owner can't leave or be demoted (409 `LAST_OWNER`): the page shows no "Rolü değiştir" on the only owner (there is no remove button on your own row either); the error text stays as a fallback.

## 4. Üyelik (`/panel/membership`, its own menu item since 2026-12-23)

`GET /providers/{id}/membership`. Shows the plan in words (Başlangıç or Profesyonel, with "· ücretsiz ay" in its free month), its state (the row is left out when it would repeat the plan, as with "Üyelik yok") and end date, and what the plan allows (team members, courses, locations). While enforcement is off the numbers read "1 kullanılıyor · en çok 10", not "1 / 10". Buying and renewing happen in the **App Store / Google Play**; the web page says where. The plan is a tinted card (name large, end date as its own line). There is no pre-launch banner.

## 5. Ayarlar (`/panel/provider/settings`, owner only)

- **Kurumu sil** (red, the only action here): `ConfirmDialog` that lists what goes with it (locations, courses, pictures, invitations, conversations) with counts and "Bu işlem geri alınamaz.", then re-authentication (doc 15) in the same dialog (`ReauthDialog`, as for deleting an account; the page itself has no password field): the **current password**, or for accounts without a password a 6-digit code sent by email (`POST .../deletion-code`, valid 15 minutes).
- Taking a kurum off the site without deleting it is **an admin action only** today (`active`, doc 23); the page does not say so.

**Review fixes (2026-12-12):** the hours preview heading is **Önizleme**. The age range has one title, "Yaş aralığı (isteğe bağlı)", over two boxes labelled "Minimum yaş" and "Maksimum yaş" with the dash exactly between them (same on the admin form and, as "Yaş aralığı", on the course form). The image format hint is written once, in the heading "Görseller (JPEG veya PNG, en çok 10 MB)". Key people (phone, email and the names) stay inside the panel: the note says only the team sees them and they are not shown on the public page (owner chose private). Konumlar: the coordinates are at the left edge over the map, "Pini kaldır" at the right; the nearby stops suggested from the map are listed 5 per page with the page buttons and arrows (the ticks stay when the page changes), and each stop shows the icon of its mode.

**Unsaved changes (2026-12-26):** leaving the form with changes that are not saved asks "Kaydedilmemiş değişiklikler var" (Çık / Vazgeç); closing the tab shows the browser's own question. After a save or a delete it does not ask (`useUnsavedGuard`).
