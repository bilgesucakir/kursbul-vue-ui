# Tab: Öğrenciler (panel students)

**Used by:** [provider side](../sides/provider.md) only. Panel menu item **Öğrenciler**, after Kurslar. **UI 12a** of club management (students and join codes). The yoklama step (12b, [panel-attendance.md](panel-attendance.md)) is built as a course tab; the student page only links to it. The aidat step (12c, [panel-dues.md](panel-dues.md)) is built: the student page shows the aidat history. The malzeme step (12d, [panel-equipment.md](panel-equipment.md)) is built: the student page shows what the student holds.

API (docs in the API repo): doc 30 (students and enrolments), doc 31 (course join codes and pending joins), doc 33 section 10 (personal price), doc 29 sections 3, 7 and 9 (the club plan), doc 27 (entitlements).

Routes: `/panel/students`, `/panel/students/new`, `/panel/students/:id`. The course page's **Üyeler** tab (`/panel/courses/:id/members`) holds the course's students, the join code and the pending joins (section 5).

## 1. Who and the plan

- **OWNER and STAFF** may read and write (`canManageStudents`); the API decides (`isProviderMember`).
- **Plan gate** (doc 27, doc 30 section 4): the entitlement `STUDENT_MANAGEMENT` is on for Pro (also in its free month), off for Starter. **Reads are never gated; writes are** (403 `PLAN_FEATURE_NOT_INCLUDED`). Before launch (`enforce` false) every kurum counts as Pro.
- The screens read the membership the Üyelik page reads (`GET /providers/{id}/membership`, `src/panel/studentPlan.ts`). Without the feature they show everything and a calm notice: "Öğrenci yönetimi Profesyonel planda. ..." with a link to Üyelik; the write buttons are left out and the fields are disabled. If the membership cannot be read, the screens stay usable and the API's 403 is the last word (said in words).
- Student **limits** do not exist (doc 30). The plan is bought in the app, never on the web (as on Üyelik).

## 2. List `/panel/students`

```
Öğrenciler                                             [Öğrenci ekle]
Ad veya soyad [____________]  Kurs [Tüm kurslar v]  Kaynak [Tüm kaynaklar v]
[Ara] Filtreleri temizle
Tümü  Aktif  Pasif
Öğrenci          Yaş  Kurslar                     Kaynak                    Uygulamada  Durum
Ayşe Yılmaz      12   Kız Voleybol Okulu          Kurum tarafından eklendi  Hayır       Aktif
Can Demir        9    Kursu yok                   Kodla katıldı             Evet        Pasif

[Yoklamayı Excel'e aktar]   (page header, right; 2026-12-18)
```

- `GET /providers/{id}/students?courseId=&status=&source=&q=&sort=&page=&size=20`. Everything is kept in the address: `?q=&course=&status=&source=&sort=&page=`. Defaults are left out.
- **Search** (name; the API folds Turkish letters) and the course and source selects are applied with **Ara** or Enter, so no request is sent for every key; changing a filter goes back to page 1. **Durum** (Tümü, Aktif, Pasif) is a row of links like Kurslar, without counts (the API has no counts endpoint). **Sırala** (at the right, 2026-12-27): ad A–Z (default) / Z–A, yaş artan / azalan, kurs adı A–Z / Z–A.
- **Kaynak:** Başvuru (`APPLICATION`), Kurum tarafından eklendi (`MANUAL`), Kodla katıldı (`JOIN_CODE`).
- **Tab numbers (2026-12-10):** Tümü, Aktif and Pasif show their counts from one `GET /students/counts?courseId=&source=&appliedViaApp=&q=` request that follows the search, the course and the source but not the status; a failed request leaves the numbers out.
- **Yoklamayı Excel'e aktar (2026-12-10):** a secondary button in the page header opens the export form for all courses (`GET /providers/{id}/attendance/export`), with an optional course, the date range and the KVKK tick; the same download helper and messages as the course export. Open on every plan.
- **Columns:** name (link; a passive student also shows "Pasif"), Yaş (the API's `age`, from the birth date), Kurslar (open enrolments), Kaynak, Uygulamada (Evet / Hayır = `linkedToAccount`; the account itself is never shown).
- **Under 700px** each row stacks with its labels (as Kurslar).
- **Empty:** no students at all: "Henüz öğrenci yok" with **Öğrenci ekle** (hidden without the plan feature). Filters with no match: "Aramanıza uyan öğrenci yok" with "Filtreleri temizle".
- A note above the list when joins wait (`GET /course-joins/count`, provider wide): "N katılım isteği yanıt bekliyor. Yanıtlamak için ilgili kursun Üyeler sekmesini açın." The count is not a menu badge (see decisions).

## 3. Öğrenci ekle `/panel/students/new`

**2026-12-10:** the student and every chosen course go in **one** `POST /students` with `courses: [{courseId, startDate?, keepDiscountedPrice?}]` (at most 20, all or nothing). The old "save the student, then enrol one by one" path is gone, and so is the "some courses could not be enrolled" message. New codes `DUPLICATE_COURSE` and `TOO_MANY_COURSES` are said in words under the courses.

One column, 560px. **No health data** (doc 29 Q-F); the note field says so.

- **Required:** first name, last name, the **full birth date** (day, month, year selects, years back to 110; `BirthDateSelect` with `min-age` 0). The age shows under it.
- **Optional:** cinsiyet (Kız / Erkek), sınıf (1 to 13; needed for Eğitim courses), the guardian block, the student's own phone and email, a note (1000 characters).
- **Under 18** (from the birth date): guardian first name, last name and a phone **or** an email are required (shown with a line, and checked before sending); the student's own phone and email are not shown (adults only; shown if a saved student already has some, so they can be cleared). **18 and over:** the guardian block is optional.
- **Courses (optional, up to 20):** a list of the kurum's courses that are not archived (drafts are fine, doc 30). Ticking a course shows **Başlangıç tarihi** (optional, empty = today) and, only when the course has an active İndirim, the tick **"İndirimli fiyat bu öğrenciye kalsın"**, **unticked by default**, with the discounted price named and what it does.
- **One request or several.** If every chosen course starts today and no tick is set, the courses go in `courseIds` of the `POST` (all or nothing, doc 30). Otherwise the student is created first and each course is enrolled in turn (`POST .../enrolments` with `startDate`, `keepDiscountedPrice`); if some course refuses, the student page opens with a warning to check the courses.
- **Errors:** checks run before sending (names, birth date, guardian, emails, grade, start dates). API codes sit under the field they belong to (`INVALID_BIRTH_DATE`, `GUARDIAN_REQUIRED`, `STUDENT_CONTACT_ADULT_ONLY`, `INVALID_PHONE`, `GRADE_*`, `GENDER_*`) or under the course list (`AGE_OUT_OF_RANGE`, `COURSE_FULL`, `COURSE_ARCHIVED`, `INVALID_START_DATE`). **`NO_ACTIVE_DISCOUNT`** (409; the İndirim ended meanwhile) says: "Bu kursta şu an geçerli bir indirim yok. İndirimli fiyat seçeneğini kaldırıp tekrar deneyin." Nothing typed is lost.
- Without the plan feature the page shows the notice and a link back.

## 4. Student page `/panel/students/:id`

**2026-12-10:** the price next to Kişisel ücret is read from the enrolment itself (`courseFree`, `coursePriceAmount`, `courseBillingPeriod`, ...), no longer from the course list (which is still loaded for the "other course" select). **Yoklama** is now a real section: a summary (lessons, Geldi, Gelmedi over every match) and a list of the student's marks across the courses, newest first, 10 a page (Önceki / Sonraki, kept in the page, not in the address, because the aidat history uses `?page=`), with an optional course and date range; each row opens that yoklama in its course. Read on every plan, also for a passive student.

```
Ayşe Yılmaz
■ Aktif
Kaynak            Elle eklendi
Uygulamada        Hayır, bağlı bir uygulama hesabı yok
[ the form: Öğrenci bilgileri, Veli bilgileri, ... ]
Durum             [Pasife al]
Kurslar           ...
Aidat             (history: course, period, amount, paid on, status; each row opens the record)
Malzeme           Şu an elinde: 2 adet; open loans [Geri al]; past loans
Yoklama           Kız Voleybol Okulu   [Yoklama]   (one link per course)
Öğrenciyi sil
```

- **Details** are the same form as "Öğrenci ekle", always editable like the course editor; a sticky bar "Kaydedilmemiş değişiklikler var" with Vazgeç and Kaydet while there are changes. `PUT` is a full replace with `version`. **Version conflict** (409 `STALE_VERSION`): "Bu öğrenciyi başka biri değiştirmiş..." with **Son hâlini yükle**; the latest saved values replace the form (the typed input is not kept, unlike the course editor; see decisions).
- **Durum:** Aktif / Pasif with **Pasife al** / **Aktif yap**. Text under it: manual enrolments end today, a passive student cannot be enrolled, application enrolments must be removed from the course first (409 `STUDENT_HAS_APPLICATION_ENROLMENTS` is said in words).
- **Kurslar:** every enrolment, open ones first: course (link), Devam ediyor / Bitti, where it came from (Başvuru ile eklendi, Elle eklendi, Katılım koduyla eklendi), **Başlangıç**, **Bitiş** (when ended), **İlk aidat dönemi** (a month; "Kaydın başladığı ay" when empty), **Kişisel ücret**.
  - **Kişisel ücret** (doc 33 section 10; `personalAmount`): shows the amount, or "Kursun ücreti" when there is none, and the course's regular price under it ("Kursun ücreti: 1.200 TL / ay"; free courses say so). **Düzenle** opens the dates and the price field with the hint **"Boş bırakırsanız kursun ücreti kullanılır."** and the course price. The amount is read in Turkish or English notation (1.200,50 or 1,200.50), above 0, at most 1.000.000, two decimals. Empty and Kaydet, or **Kişisel ücreti kaldır**, sends `null` (the API's full replace). A free course takes none (400 `PERSONAL_AMOUNT_ON_FREE_COURSE`, said under the field).
  - **Kaydı bitir** (open enrolments the kurum opened): optional end date (not in the future), `POST .../end`. An enrolment an **application** opened has no such button, only "Bu kayıt bir başvuruyla açıldı. Kurstan çıkarma başvuru üzerinden yapılır." (409 `ENROLMENT_FROM_APPLICATION`).
  - **Başka bir kursa ekle:** a course not archived and not already open, optional start date, and the İndirim tick when the course has one (unticked). A passive student sees why it is not possible.
- **Aidat (UI 12c):** the history from `GET /students/{studentId}/dues`, newest period first, 10 a page (`?page=`), cancelled records too (grey); each row names the course (a link to that record), the period in words, the amount, "Ödeme tarihi ..." and the status (Ödendi or İptal edildi). Empty: "Bu öğrenci için aidat kaydı yok." A read, open on every plan. Details: [panel-dues.md](panel-dues.md) section 6.
- **Malzeme (UI 12d):** `StudentEquipment.vue` from `GET /students/{studentId}/equipment`: "Şu an elinde: n adet", the open loans (item, quantity, days, **Gecikti**, **Geri al** back to this page) and the past loans below (Geri alındı, Verildi, geri alınmayacak), shown with a **Daha fazla göster** button (the `?page=` of this page belongs to the aidat history). A link to the Malzeme list. Reads are open on every plan; **Geri al** needs the `EQUIPMENT` entitlement. Details: [panel-equipment.md](panel-equipment.md) section 8.
- **Yoklama (2026-12-10):** the history comes from `GET /students/{studentId}/attendance` (summary and a paged list), see the note above; it replaces the links-only version of UI 12b.
- **Öğrenciyi sil:** only for `MANUAL` students (ConfirmDialog; "Bu işlem geri alınamaz."). Others show the API's rule: a student from an application or a join code is made passive instead. 409 `STUDENT_HAS_EQUIPMENT_OUT` is said in words.
- Without the plan feature: everything is readable, the form is disabled and no button is shown.

## 5. Course page, Üyeler tab

`/panel/courses/:id/members` (replaces the "Çok yakında" placeholder). The tab label shows the number of pending joins ("Üyeler 3"): one `GET /course-joins/count?courseId=` (`pending`), loaded with the course and again after each answer. Each pending join says its last day to answer from the API's `expiresAt` (no more "created + 30 days").

1. **Bu kursun öğrencileri:** students with an open enrolment in this course (`courseId` filter, first 100, with a link to the filtered student list when there are more): name (link) and age.
2. **Katılım kodu** (doc 31):
   - A short text first: "Kodu velilere siz iletin. Kursbul velilere SMS ya da e-posta göndermez. ..." (giving the code is the kurum's job).
   - No code yet: "Bu kurs için henüz katılım kodu yok." and an **end date** field (required, today to 180 days ahead) with **Kodu oluştur**.
   - A code: the 8 characters in large letters with **Kopyala**, its state (Açık / Kapalı / Süresi doldu), the end date; a date field with **Tarihi kaydet**, **Kodu kapat / Kodu aç**, **Kodu yenile** (ConfirmDialog: the old code stops at once).
   - The end date is sent as the end of the chosen day (browser time zone); the last choosable day is 179 days ahead so the API's 180 day limit holds. Archived courses have no code (the API answers 404 and 409).
3. **Bekleyen katılımlar:** each join: the student's name, the **account's display name** (`requesterName`, never an email), birth date and age, gender and grade when given, the guardian with phone, **when it was requested**, and the last day it can be answered (30 days). **Suggested matches** (name and birth date, guardian phone, account email) are listed with why; a student linked to another account or a passive one is shown as not choosable.
   - **Kabul et** opens a small form: "Yeni öğrenci olarak ekle" (default) or "Mevcut bir öğrenciyle eşleştir" (one of the suggested students), plus the İndirim tick when the course has an active İndirim. The result and errors (`COURSE_FULL`, `NO_ACTIVE_DISCOUNT`, `STUDENT_LINKED_TO_OTHER_ACCOUNT`, `STUDENT_PASSIVE`, `JOIN_NOT_PENDING`) are shown at the top of the tab.
   - **Reddet** asks (ConfirmDialog) with an optional reason (up to 500; the person who asked sees it).
   - A note: "Yanıtlanmayan istekler 30 gün sonra kendiliğinden kapanır."
4. **Plan:** without the feature the tab shows the notice and the data, no write button, and says that a code does not work then (users get a generic "code not found", doc 31 section 8).

## 6. Decisions (the spec was silent)

- **Menu badge:** none. The only count the API gives is provider wide, and the joins are answered on course pages, so a badge on Öğrenciler would point at a list that cannot answer them. The count shows as a note on the list and per course on the tab.
- **Matching** is limited to the API's suggestions. There is no search for any other student; if the kurum added the child under another spelling, they accept as new and merge later (no merge exists yet, see API gaps in the report).
- **Version conflict** on a student reloads the latest and asks the person to redo the changes (no side by side view like the course editor).
- **Ending and renewing** are not "are you sure" cases by DESIGN.md rule 6, except **Kodu yenile** (the old code stops at once, parents may have it) and **Reddet** (asked for), which use the same ConfirmDialog.
- **Course price** next to Kişisel ücret comes from the enrolment (`coursePriceAmount` and the other `course*` fields, 2026-12-10); the course list is only read for the "other course" select.
- **First aidat period** is picked as a date (any day of the month, doc 33) and shown as a month.
- "Uygulamada" is `linkedToAccount`, as asked; the API's `appliedViaApp` (source is an application) is not shown.
- Archived courses are not offered when enrolling (the API refuses them).

## 7. Tests

`src/panel/studentForm.test.ts` (age, the form, courses chosen, filters, personal price, join code date, accept form), `src/api/students.test.ts`, `src/views/panel/studentViews.test.ts` (list, add, student page, Üyeler tab, plan gate), `src/i18n/errorCodes.test.ts` (codes in both languages). Manual steps: [manual-tests.md](../manual-tests.md) section 7.

**Review fixes (2026-12-11):** **Pasif** is its own column, **Durum** (Aktif / Pasif). `MANUAL` reads "Kurum tarafından eklendi". The search row's **Ara** button lines up with the bottom of the fields. **Öğrenci ekle** is a small button with a + icon; **Yoklamayı Excel'e aktar** is a green Excel button with the download icon, under the table.

**Review fixes (2026-12-12):** **Durum** is a select (Tümü, Aktif, Pasif with the counts in the option text, "Aktif (5)") between Kaynak and the Ara button, applied with Ara (the chip row is gone). The export button reads **Excel'e aktar**.

**Owner UI fixes (2026-12-18):** the name column is "Ad soyad" (was "Öğrenci"); "Yoklamayı Excel'e aktar" moved into the page header, at the right before "Öğrenci ekle", and its form opens under the header (DESIGN.md section 4, Excel'e aktar). The pager has space only above it.

**Design pass 1 (2026-12-18).** The list header says "128 öğrenci, 112 aktif" under the title. One search field with **Ara** (the filled primary; Enter works too); **Durum** is a switch Tümü / Aktif / Pasif with the counts and changes the list at once; **Kurs** and **Kaynak** are filter groups behind "Daha fazla filtre" (they apply when chosen); the filters that are set show as removable chips with "Filtreleri temizle". Names have an initials circle. On phones each row is a small card (the name first, then Yaş, Kurslar, Kaynak, Uygulamada, Durum with their labels); nothing scrolls sideways. The same table-to-cards pattern is used on every panel and admin table.

**Unsaved changes (2026-12-26):** leaving the form with changes that are not saved asks "Kaydedilmemiş değişiklikler var" (Çık / Vazgeç); closing the tab shows the browser's own question. After a save or a delete it does not ask (`useUnsavedGuard`).

**List tools (owner 2026-12-27):** Durum, Kurs and Kaynak at the left and work at once, Sırala at the right of the same line (the selects narrow to fit), the name search over the full width on the next row. One **Filtreleri temizle**; the chips that repeated the chosen filters are gone. The whole row is highlighted on hover.

**Owner 2026-12-27, Üyeler tab:** "Bu kursun öğrencileri" is a table with Durum, Kaynak, Sırala, a name search and pages of 20; the age is in brackets after the name.
