# Tab: Kurslar (panel courses)

**Used by:** [provider side](../sides/provider.md) only (panel menu; phone tab "Kurslar"). The user side has [my-courses.md](my-courses.md) ("Kurslarım"), a different page. **UI step 4** (list, form, publish), UI 7 and 8 fill the course's other tabs.

Routes: `/panel/courses`, `/panel/courses/new`, and one course `/panel/courses/:id` with its tabs. API: doc 16 (courses), doc 19 (applications), doc 20 (course space), doc 02 (fields and rules).

## 1. List

```
Kurslar                                                  [Kurs ekle]
Tümü 5 · Yayında 3 · Taslak 1 · Arşivde 1
───────────────────────────────────────────────────────────────────────
Kurs                       Durum          Başvuru         Güncellendi
Kız Voleybol Okulu         ■ Yayında      açık · 3 yeni   2 gün önce
Yetişkin Yüzme Kursu       ■ Taslak       –               bugün
Piyano (birebir)           ■ Yayında      kapalı          1 hafta önce
───────────────────────────────────────────────────────────────────────
```

`GET /providers/{id}/courses?status=&type=&sort=&page=`. Rows (`DataRows`), the name links to the course. **Sırala:** son güncellenen (default), en eski, ada göre A–Z / Z–A (API `sort` needed; today fixed to last updated). A course on admin hold shows "■ Kursbul tarafından durduruldu" and the note.

## 2. One course

```
Kız Voleybol Okulu                                     [Yayınla]   ⋯
■ Taslak · Spor › Voleybol · Grup
Bilgiler   Program ve ücret   Başvurular 3   Üyeler 12   Kurs alanı
───────────────────────────────────────────────────────────────────────
```

- Header: the name, a status line, the one main action that fits the status (**Yayınla** for a draft, **Başvuruları kapat / aç** for a published one), and a `⋯` menu with the rest: Önizle (the public page), Kopyala (`duplicate`), Arşivle, Sil (only without applications; 409 `COURSE_HAS_APPLICATIONS` otherwise, said in words).
- **Tabs** (`PageTabs`, each a route):

| Tab | Route | What |
|---|---|---|
| Bilgiler | `/panel/courses/:id` | name, type and branch, format, description, ages or grades (Eğitim), gender / para / tryout / health report (sports only), level, place (venue, home visit, outdoors, online, to be agreed), accessibility approach. |
| Program ve ücret | `/panel/courses/:id/schedule` | period (all year, seasonal, fixed), dates, schedule slots (1–21, day and times), capacity, free or price with billing period, price notes, **İndirim** (section 3a), equipment answers, other fees (names only) |
| Başvurular | `/panel/courses/:id/applications` | this course's applications, the same list as [panel-applications.md](panel-applications.md) with the course filter fixed |
| Üyeler | `/panel/courses/:id/members` | accepted people; "Kurstan çıkar" (`remove`, note optional, shown to the person) |
| Kurs alanı | `/panel/courses/:id/space` | announcements (write, pin, edit, delete) and events; members read them (doc 20) |

## 3. The form (create and edit)

- One column, 560px, the two form tabs above. A new course is always a draft (`POST`); "Kaydet" saves without publishing.
- **Fields follow the type** (doc 16): choosing Eğitim swaps ages for grades; sports-only fields appear only for Spor; the branch picker lists the type's categories, branches and sub-branches, with "Diğer" for a typed name.
- **Errors** come back by `code` and are shown under the field they belong to (`INVALID_BRANCH`, `AGE_REQUIRED`, `PRICE_REQUIRED`, `LOCATION_REQUIRED`...). The form keeps the person's input.
- **Edit uses `version`** (optimistic locking): if a colleague saved first, the page says "Bu kurs siz düzenlerken değişti." with "Son hâlini yükle" (your changes are shown next to the new values, not lost).
- The save bar stays at the bottom of the window while there are unsaved changes (provider.md 3.1).

## 3a. İndirim (course discount, planned)

The kurum may show a discount on the course price (owner decision 2026-12-06). Display only: Kursbul takes no payment.

```
İndirim
( ) İndirim yok   (•) Yüzde   ( ) Tutar
[ 10 ] %          Bitiş tarihi (isteğe bağlı) [ 31.01.2027 ]
Görünecek fiyat: ~~1.200 TL~~ 1.080 TL / ay
```

- Percent 1–99, or an amount below the price. Not for free courses.
- The form shows the price people will see, as it will look, before saving.
- With an end date the discount disappears by itself after that day.
- In the course list a discounted course shows "İndirimli" next to its status.
- Word: always **İndirim**, never "kampanya" (that word is for sponsor deals, [promotions.md](promotions.md)).
- API: `discountType`, `discountValue`, `discountEndsAt` (doc 16, planned).

## 4. States

Empty list: "İlk kursunuzu ekleyin. Taslak olarak kaydedip hazır olunca yayınlayabilirsiniz." with "Kurs ekle". Publishing with a missing field: the API's code, and the tab and field it belongs to.
