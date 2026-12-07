# Tab: Kurum (the kurum itself)

**Used by:** [provider side](../sides/provider.md) only (panel menu; phone tab "Kurum"). Five pages, shown under "Kurum" in the menu while one is open. **Owners and staff both edit Bilgiler and Konumlar**; Ekip and Üyelik are owner only, Ayarlar is hidden from staff (provider.md section 5). **UI step 3** (Üyelik with the store work).

API: doc 15 (providers, locations, members, invitations, deletion), doc 27 (membership), doc 25 (images), doc 02 (fields and rules).

## 0. Creating the kurum (`/panel/new`)

Shown when the manager has no kurum (provider.md section 6). A short form: kurum type (Kulüp, Okul / kurs merkezi, Belediye, Bireysel eğitmen), name, city and district, then **Kurum oluştur** (`POST /providers`). The rest is filled in on Bilgiler afterwards; the page then shows "Kurumunuz oluşturuldu. Şimdi bilgilerinizi tamamlayın." **Davet kodum var** joins an existing kurum instead (`POST /provider-invitations/accept`).

> **Build differences (UI 3, 2026-12-07):** (1) The create form asks type, name and **phone or email** instead of city and district: the API has no city or district on a kurum and refuses a kurum without a contact (`CONTACT_REQUIRED`); places are the locations. (2) "Founded" is left out: the API has no such field. (3) "Davet kodum var" exists only on `/panel/new`; a manager who already has a kurum is redirected to `/panel`. (4) Ekip for staff is a short note (the member list is owner only in the API), Ayarlar is hidden from staff. (5) The `LOCATION_IN_USE` message cannot name the courses: the API's error has no course list. (6) Transit stop suggestions work on a **saved** location with a pin, so a new location stays open after the first save. (7) Accessibility questions are Evet / Hayır only (the API requires true or false; "don't know" cannot be saved). (8) Roles are written "Kurum yöneticisi" / "Kurum çalışanı".

## 1. Bilgiler (`/panel/provider`)

`GET` / `PUT /providers/{id}` (full replace with `version`). One column, sections with an h2:
- **Kurum:** type, name, about, founded, active athlete count (clubs).
- **Görseller:** logo and cover (doc 25 upload flow), each with "Değiştir" and "Kaldır".
- **İletişim:** phone, email, website, social links (Instagram, Facebook, X, YouTube, TikTok, LinkedIn, other). The form says that **phone and email are shown publicly** on the kurum and course pages (doc 15).
- **Kilit kişiler** (clubs and schools): up to 20 people with title and contact.
- **Engelli bireylerle çalışma:** yes / no, approach, types.
- **E-posta:** monthly summary email on / off.
- **Hizmet bölgeleri** (individual tutors who visit homes): districts (`PUT .../service-areas`).

A link at the top: "Kurum sayfanızı görün" (the public page, new tab).


### 1a. Çalışma saatleri picker (owner decision 2026-12-07, planned; waits for the API step in API STATUS "Next steps" 7)

Today a free text field. It becomes **7 days + a holiday flag**:

```
Günler:  (•) Hafta içi   ( ) Hafta sonu   ( ) Her gün   ( ) Özel seçim
  Pzt–Cuma   [08:00] – [17:00]
Özel seçim: every day with its own tick and range (an unticked day is "Kapalı")
[✓] Resmi tatillerde kapalı
Ek not (isteğe bağlı): [ Arife günleri 13:00'e kadar ]
```

- Hafta içi / Hafta sonu / Her gün: one range fills those days. Changing one day switches to Özel seçim with the values kept.
- One time range per day. Closing time after opening time.
- Examples it must cover: "hafta içi her gün 8–17"; "Pzt–Salı 10–16, Çrş–Cuma 12–18, Cumartesi 8–12"; "her gün 12–18, resmi tatiller hariç".
- The kurum page shows it as text, e.g. "Hafta içi 08:00–17:00 · Resmi tatillerde kapalı".
## 2. Konumlar (`/panel/provider/locations`)

```
Konumlar                                                 [Konum ekle]
───────────────────────────────────────────────────────────────────────
Kadıköy spor salonu       Ana konum · Caferağa, Kadıköy · haritada   Düzenle
Moda havuzu               Moda, Kadıköy · adres gizli                Düzenle
───────────────────────────────────────────────────────────────────────
```

**Location form** (doc 02 "Venue form flow"):
1. Name (optional), district and **mahalle** (required), street address (optional).
2. **"Haritada bul"** suggests a pin from the address (`POST .../locations/geocode`); the map (MapLibre, our OSM basemap) shows it and the pin can be **dragged**. Nothing is saved until "Kaydet". No result: the map centres on the district and the person places the pin.
3. **"Tam adresi göster"** switch: only with a pin (`COORDINATES_REQUIRED`). Only these venues are on the public map; the form says so.
4. **Erişilebilirlik:** each question yes / no / don't know, plus a free note.
5. **Yakındaki toplu taşıma:** suggested stops (`.../transit-stops/suggestions`), ticked to keep; only ticked ones are saved.
6. "Ana konum" (at most one).

Delete: `ConfirmDialog`. A venue used by a course that is not archived can't be deleted (409 `LOCATION_IN_USE`); the page says so with the course names. Archived courses don't block it.

## 3. Ekip (`/panel/provider/team`)

```
Ekip                                                  [Davet gönder]
Başlangıç planında 1, Profesyonel planda 10 ekip üyesi olabilir. (1 / 10)
───────────────────────────────────────────────────────────────────────
Elif Kaya                Kurum yöneticisi
Mert Demir               Kurum çalışanı                  Rolü değiştir · Çıkar
───────────────────────────────────────────────────────────────────────
Bekleyen davetler
ayse@ornek.com           Kurum çalışanı · 3 gün içinde sona eriyor     Geri al
```

- **Davet gönder:** email and role (Kurum yöneticisi / Kurum çalışanı (EN: Provider manager / Provider staff); API OWNER / STAFF). The person gets a code by email, valid 7 days; they need a verified kurum account with the same email (doc 15). The plan limit is shown before inviting, not only as an error. The limit counts team members of both roles plus open invitations, so it is worded "ekip üyesi" (EN team members), and the list is headed "Ekip üyeleri".
- Removing a member or changing a role: `ConfirmDialog`. The last owner can't leave or be demoted (409 `LAST_OWNER`): the page shows no "Rolü değiştir" on the only owner (there is no remove button on your own row either); the error text stays as a fallback.

## 4. Üyelik (`/panel/provider/membership`)

`GET /providers/{id}/membership`. Shows the plan in words (Başlangıç, Profesyonel or Ücretsiz dönem), its state (the row is left out when it would repeat the plan, as in the free period) and end date, and what the plan allows (team members, courses, locations). While enforcement is off the numbers read "1 kullanılıyor · lansmandan sonra en çok 10", not "1 / 10". Buying and renewing happen in the **App Store / Google Play**; the web page says where. While membership enforcement is off (until launch, doc 27) the page says "Lansmana kadar tüm özellikler açık."

## 5. Ayarlar (`/panel/provider/settings`, owner only)

- **Kurumu sil** (red, the only action here): `ConfirmDialog` that lists what goes with it (locations, courses, pictures, invitations, conversations) with counts and "Bu işlem geri alınamaz.", then re-authentication (doc 15): the **current password**, or for accounts without a password a 6-digit code sent by email (`POST .../deletion-code`, valid 15 minutes).
- Taking a kurum off the site without deleting it is **an admin action only** today (`active`, doc 23). If owners need a "pause" later, it is a new API step.
