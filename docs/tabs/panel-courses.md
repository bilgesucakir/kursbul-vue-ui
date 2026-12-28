# Tab: Kurslar (panel courses)

**Used by:** [provider side](../sides/provider.md) only (panel menu; phone tab "Kurslar"). The user side has [my-courses.md](my-courses.md) ("Kurslarım"), a different page. **UI step 4** (list, form, publish), UI 7 and 8 fill the course's other tabs.

Routes: `/panel/courses`, `/panel/courses/new`, and one course `/panel/courses/:id` with its tabs. API: doc 16 (courses), doc 19 (applications), doc 20 (course space), doc 02 (fields and rules).

## 1. List

```
Kurslar                                                  [Kurs ekle]
Tümü 5 · Yayında 3 · Taslak 1 · Arşivde 1
Kurs                       Durum          Başvuru         Güncellendi
Kız Voleybol Okulu         ■ Yayında      açık · 3 yeni   2 gün önce
Yetişkin Yüzme Kursu       ■ Taslak       –               bugün
Piyano (birebir)           ■ Yayında      kapalı          1 hafta önce
```

`GET /providers/{id}/courses?status=&type=&sort=&page=`. Rows of a table, the name links to the course. **Durum** is a select without counts, **Sırala** sits at the right (son güncellenen by default, en eski güncellenen, ad A–Z / Z–A; `?sort=`), and a search by name runs over the full width under them (`?q=`) (2026-12-27). A course on admin hold shows "■ Kursbul tarafından durduruldu" and the note.

## 2. One course

```
Kız Voleybol Okulu                                     [Yayınla]   ⋯
■ Taslak · Spor › Voleybol · Grup
Bilgiler   Program ve ücret   Takvim   Başvurular 3   Üyeler 12   Yoklama   Aidat   Kurs alanı
```

- Header: the name, a status line, the one main action that fits the status (**Yayınla**, green, for a draft, **Başvuruya kapat** (red) / **Başvuruya aç** for a published one; owner 2026-12-23), and a `⋯` menu with the rest: Önizle (the public page), Kopyala (`duplicate`), Taslağa al and Arşivle (yellow), Sil (red) (only without applications; 409 `COURSE_HAS_APPLICATIONS` otherwise, said in words).
- **Tabs** (`PageTabs`, each a route):

| Tab | Route | What |
|---|---|---|
| Bilgiler | `/panel/courses/:id` | name, type and branch, format, description, ages or grades (Eğitim), gender / para / tryout / health report (sports only), level, place (venue, home visit, outdoors, online, to be agreed), accessibility approach. |
| Program ve ücret | `/panel/courses/:id/schedule` | period (all year, seasonal, fixed), dates, schedule slots (1–21, day and times), capacity, free or price with billing period, price notes, **İndirim** (section 3a), equipment answers, other fees (names only) |
| Başvurular | `/panel/courses/:id/applications` | this course's applications, the same list as [panel-applications.md](panel-applications.md) with the course filter fixed |
| Üyeler | `/panel/courses/:id/members` | **Built in UI 12a:** the course's students, the **Katılım kodu** and the **Bekleyen katılımlar**, see [panel-students.md](panel-students.md) section 5. The label shows the number of pending joins ("Üyeler 3"). Accepted applications and "Kurstan çıkar" (`remove`, note optional, shown to the person) come with UI 7 |
| Yoklama | `/panel/courses/:id/attendance` (and `/attendance/new`, `/attendance/:sessionId`) | **Built in UI 12b:** the course's yoklamas, newest first, **Yoklama al**, one yoklama (edit, delete) and **Excel'e aktar**; see [panel-attendance.md](panel-attendance.md). Needs the plan feature `ATTENDANCE` for writes |
| Aidat | `/panel/courses/:id/dues` (and `/dues/:duesId`) | **Built in UI 12c:** the period picker that follows the billing period, the records and the students with no record, **Ödendi**, bulk, several periods, one record (Düzelt, İptal et) and **Excel'e aktar**; see [panel-dues.md](panel-dues.md). Needs the plan feature `DUES` for writes |
| Kurs alanı | `/panel/courses/:id/space` | announcements (write, pin, edit, delete) and events; members read them (doc 20) |
| Takvim | `/panel/courses/:id/calendar` | read only: one month with the lessons, the dues period, announcements and events (section 9) |

## 3. The form (create and edit)

- One column, 560px, the two form tabs above. A new course is always a draft (`POST`); "Kaydet" saves without publishing.
- **Fields follow the type** (doc 16): choosing Eğitim swaps ages for grades; sports-only fields appear only for Spor; the branch picker lists the type's categories, branches and sub-branches, with "Diğer" for a typed name.
- **Errors** come back by `code` and are shown under the field they belong to (`INVALID_BRANCH`, `AGE_REQUIRED`, `PRICE_REQUIRED`, `LOCATION_REQUIRED`...). The form keeps the person's input.
- **Edit uses `version`** (optimistic locking): if a colleague saved first, the page says "Bu kurs siz düzenlerken değişti." with "Son hâlini yükle" (your changes are shown next to the new values, not lost).
- The save bar stays at the bottom of the window while there are unsaved changes (provider.md 3.1).

## 3a. İndirim (course discount)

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
- API: `discountType`, `discountValue`, `discountEndsAt` (doc 16, built).

## 4. States

Empty list: "İlk kursunuzu ekleyin. Taslak olarak kaydedip hazır olunca yayınlayabilirsiniz." with "Kurs ekle". Publishing with a missing field: the API's code, and the tab and field it belongs to.

## 5. As built (UI 4, built and browser-checked 2026-12-07 as an owner)

Where the built page differs from the plan above, or a choice was made:

- **List:** the tab counts come from one request, `GET /courses/counts` (2026-12-10; before, one list request per status). The list rows carry `onAdminHold`, `adminHoldNote`, `newApplicationCount` and `pendingJoinCount`: a course on hold shows the pill "Kursbul tarafından durduruldu" next to its status with the admin note under it, and the Başvuru column links "N yeni" to the course's Başvurular tab and "N katılım isteği" to its Üyeler tab (nothing when 0). Sorts: Son güncellenen (`NEWEST`), En eski (`OLDEST`), Ada göre A–Z / Z–A (`NAME_ASC`, `NAME_DESC`). Filter, sort and page are in the address. The rows are a table (columns on wide screens, stacked with labels under 700px), not a `DataRows` component. "3 yeni" is not shown (no count in the list items) and the admin hold is not shown in the list (the list items lack `onAdminHold`); both wait for the API. The hold and its note are shown on the course page.
- **Course page:** `/panel/courses/new` is the same page without a saved course (two tabs, no main action). The two form tabs share one form and one `PUT`, so unsaved input survives switching tabs. Üyeler is a route with its own screen and Kurs alanı is built (see the last section) (Başvurular is built, see below).
- **Menu:** Kopyala, **Taslağa al** (`unpublish`, added because a published course otherwise has no way back), Arşivle, Sil. Arşivle asks in the same dialog as Sil because an archived course is an end state. **Önizle is left out** until a public course page route exists.
- **Yayınla** with unsaved changes saves first, then publishes; the button turns secondary while the save bar shows.
- **Branch picker:** one list grouped by category with "Diğer (kendim yazacağım)"; sub-branches as checkboxes (at most 10) for a listed branch.
- **Place:** a club, school or municipality offers "one of the kurum's locations" and online; an individual teacher all five (doc 16).
- **İndirim** is on Program ve ücret, hidden for free courses; the preview shows the old price struck through, the new price and the billing unit. An end date in the past is accepted (as the API does) with a note.
- **Errors:** checks run before sending; API codes that belong to one field are shown under it and the page opens the tab that holds the field (`src/panel/courseForm.ts`, `fieldForCourseErrorCode`). Other codes (for example `PROVIDER_INCOMPLETE`, `COURSE_HAS_APPLICATIONS`) are shown at the top, in words.
- **Version conflict:** "Bu kurs siz düzenlerken değişti." with "Son hâlini yükle". Loading shows the latest saved values and lists the fields the person had changed ("Kaydedilmemiş değişiklikleriniz"), with "Değişikliklerimi geri getir" to put them back over the new values before saving.
- **Save bar:** sticky at the bottom while there is anything unsaved (Vazgeç, Kaydet). Leaving the page with unsaved input does not ask (only deleting asks, DESIGN.md).
- **Archived courses** are read only (the API answers `COURSE_ARCHIVED`); duplicating still works.
- **Permissions:** owners and staff can do everything here (`canManageCourses`); the API decides.

## 6. Üyeler tab (UI 12a, built and browser-checked 2026-12-08)

It lists the students with an open enrolment, holds the join code (create with an end date up to 180 days, copy, on / off, renew) and the pending joins (accept by matching or creating, reject with a reason), and says that giving the code to the velis is the kurum's job. The number of pending joins is read with `GET /course-joins/count?courseId=` when the course loads and after each answer. Writes need the plan feature `STUDENT_MANAGEMENT`; without it the tab shows a calm notice and no write buttons. Details and decisions: [panel-students.md](panel-students.md). The course page now also gives its saved course to the tabs (`course` in `src/panel/courseEditor.ts`) and its pending count (`src/panel/joinCount.ts`). Kurs alanı is still "Çok yakında".

## 7. Yoklama tab (UI 12b, built and browser-checked 2026-12-08)

A new tab after Üyeler and before Kurs alanı (only on a saved course): `/panel/courses/:id/attendance` (list), `.../attendance/new` (take) and `.../attendance/:sessionId` (open, correct, delete). The tab stays marked on the two deeper pages (`exact: false`). The tabs read the saved course from `src/panel/courseEditor.ts` (its id and its schedule slots for the lesson-time suggestions). An archived course can take yoklama too. Writes need the plan feature `ATTENDANCE`; without it a calm notice and no write buttons. Everything about the screens, the Excel export and the decisions: [panel-attendance.md](panel-attendance.md).

**2026-12-10:** the list has a student filter (a select of the course's students, `?student=` in the address) with the API's `studentId`; each row then says "Geldi" / "Gelmedi" (`studentPresent`) and a summary of that student's marks shows (`.../attendance/summary`).

## 8. Aidat tab (UI 12c, built and browser-checked 2026-12-08)

A new tab after Yoklama and before Kurs alanı (only on a saved course): `/panel/courses/:id/dues` (the period, the records, the students with no record) and `.../dues/:duesId` (one record: Düzelt, İptal et). The tab stays marked on the deeper page (`exact: false`). The period picker follows the course's `billingPeriod` (month, twelve months, term date, lesson date, none) and the period lives in the address (`?period=`). A course with no price shows a short note and, since 2026-12-10, its old records (the API answers `courseFree: true` with the records only; nothing can be recorded). The tabs read the saved course from `src/panel/courseEditor.ts`. An archived course can still record and be read. Writes need the plan feature `DUES`; without it a calm notice and no write buttons. Kursbul only records: the screens never say makbuz or fatura. Everything about the screens, the Excel export and the decisions: [panel-dues.md](panel-dues.md).

## Başvurular tab (UI 7, built and browser-checked 2026-12-08)

It shows the applications of this course (the list of [panel-applications.md](panel-applications.md) with the course fixed, same filters in the address, default Yeni oldest first). The tab label shows the number of unseen applications of the course (`Başvurular 3`), read with one request (`applications?unseen=true&size=1`) when the course loads. Code: `src/views/panel/course/CourseApplicationsTab.vue`.

## Kurs alanı tab (UI 8, built 2026-12-09, browser-checked 2026-12-09 on the kurum side)

`/panel/courses/:id/space`, `CourseSpaceTab.vue`. Two views in a `.seg` control, kept in the address: **Duyurular** (default) and **Etkinlikler** (`?view=events`, `upcoming=1` for Yaklaşan, `past=1` for Geçmiş; Tümü is the default). In both the title stands alone, and the row under it has the filter at the left and the add button at the right (owner 2026-12-28); without any record the filter is hidden. Lists load 20 at a time; "Daha fazla göster" adds the next page.

- **Duyurular:** the API orders them (pinned first, then newest). Each shows the title, the text with line breaks kept (CSS only, no `v-html`), a "Sabitlendi" pill, the day in Turkish and "x / y kişi okudu" (or "Henüz üye yok" when nobody is a member yet). The filter is **Tümü / Herkes gördü / Görmeyen var** (`?seen=1`, `?seen=0`); an announcement without a member yet is only in Tümü. The API has no such filter, so while it is on every page is read (100 at a time) and filtered in the browser. **Duyuru ekle** opens the form (Başlık 150, Metin 5000, tick box "Başa sabitle"); **Düzenle** opens the same form filled in, in place; **Sil** asks first. The form says members are notified for a new announcement, not for edits. Remaining characters are shown only near the limit.
- **Etkinlikler:** title, date and time range on the Turkish clock, place, description, link (only http and https, opens in a new tab with `rel="noopener noreferrer"`) and the read count. The form uses the shared `DateField` and `TimeField` (start required, end optional and not before the start, checked before sending). The chosen Istanbul day and time become an ISO instant in `src/panel/eventTime.ts` (Turkey is UTC+3 all year). Note on the form: Kursbul takes no sign-ups; an event only informs.
- **Rules:** an archived course is read only (a short note, no write buttons). Writing events needs the plan feature `COURSE_SPACE_EVENTS` (`useFeaturePlan`); without it a calm note says so and the event write buttons are hidden. Announcements are open on every plan. Both OWNER and STAFF may write. The codes `COURSE_ARCHIVED`, `PLAN_FEATURE_NOT_INCLUDED`, `TOO_MANY_REQUESTS` (60 posts per hour), `EVENT_END_BEFORE_START`, `INVALID_URL` and the two not-found codes have their own words under `panelSpace.errors` (`src/panel/spaceErrors.ts`).
- **Files:** `src/views/panel/course/CourseSpaceTab.vue`, `src/components/panel/space/AnnouncementForm.vue` and `EventForm.vue`, `src/panel/spaceForm.ts` (checks and requests), `eventTime.ts`, `spaceErrors.ts`. Tests: `src/views/panel/courseSpace.test.ts`, `src/panel/eventTime.test.ts`.

### "Mesaj gönder" per row (2026-12-10)

Each row of the list (here and on `/panel/applications`, one shared `ApplicationList`) has a quiet **Mesaj gönder** button while the application is SUBMITTED, IN_REVIEW, TRYOUT_PENDING or ACCEPTED (the same statuses as the application page). It opens `ProviderMessageDialog`, which starts the thread (`POST .../applications/{id}/conversation`) and goes to `/panel/messages/{id}`. Test: `applicationViews.test.ts`.

**Review fixes (2026-12-11):** **Kurs ekle** is a small button with a + icon. In the course tabs: **Etkinlik ekle**, **Ders ekle** and **Ücret ekle** carry the + icon; the Yoklama and Aidat tabs have their green **Excel'e aktar** button under the list.

**Kurs alanı review (2026-12-12):** the tab has the title "Kurs alanı" and the Duyurular | Etkinlikler switch on one level; under it the section title ("Duyurular" or "Etkinlikler") on the left and **Duyuru ekle** / **Etkinlik ekle** on the right on one line, above one card. The new form, the list and the empty state are in the card; for events the Yaklaşan / Geçmiş filter is a row of filter chips under the section title, above the card. **Web round 2 (2026-12-13):** the Duyurular | Etkinlikler switch is on its own row under the "Kurs alanı" title and is the only segmented control.

## 9. Takvim tab (built and browser-checked 2026-12-24)

After Program ve ücret (owner, 2026-12-27), on a saved course: `/panel/courses/:id/calendar`. One month, Monday first, with Bugün and the previous / next month buttons; the list under the month shows the chosen day (today, or the first day of a month you move to). Read only: the other tabs change these. Rules in `src/panel/courseCalendar.ts` (tests next to it).

- **Ders** (education blue): every day whose weekday has a lesson in the program, inside the course start and end dates; the line says the start time.
- **Aidat dönemi** (crafts orange): only on a paid monthly course with the payment reminder on, and not on Başlangıç (DUES). The days from the reminder's first to last day are tinted; the first and last day also say "Aidat başlar" / "Aidat son gün". A period that wraps (25th to 5th) covers the end and the start of the month; a day past the month's end counts as its last day.
- **Duyuru** (music yellow): the day it was posted, with the time and title.
- **Etkinlik** (sports green): the day it starts, with the time and title; hidden on Başlangıç (COURSE_SPACE_EVENTS).
- Each kind is a soft tint of its colour with ink text, never a dot (owner 2026-12-24). A day shows at most three lines and "+n daha"; on a phone the lines are thin colour bars and the list under the month has the words.
- Data: the course (program and dates), the newest 100 announcements, 100 upcoming and 100 past events, and the dues reminder.

**Unsaved changes (2026-12-26):** leaving the form with changes that are not saved asks "Kaydedilmemiş değişiklikler var" (Çık / Vazgeç); closing the tab shows the browser's own question. After a save or a delete it does not ask (`useUnsavedGuard`).
