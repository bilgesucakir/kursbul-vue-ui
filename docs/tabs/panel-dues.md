# Tab: Aidat (dues; a course tab and a panel menu page)

**Used by:** [provider side](../sides/provider.md) only. **UI 12c** of club management (API doc 33, plan in doc 29 section 4). Two places: the **Aidat** tab of one course (after Yoklama, before Kurs alanı) and the panel menu page **Aidat** (after Öğrenciler). The student page also shows the history (section 6). Built 2026-12-08; both pages rebuilt 2026-12-27 (owner): **payments are entered in the course tab, the menu page only shows**.

API (docs in the API repo): doc 33 (dues), doc 30 (the enrolment that says who is asked, `personalAmount`, first aidat period), doc 24 (Excel exports, KVKK flag), doc 27 (entitlement `DUES`), doc 29 section 4 (screens and wording).

**Kursbul only records.** An aidat record says "this student paid this period of this course, this amount, on this day". Nothing is charged, nothing is a debt, no automatic records, no part payments, no payment links. The screens never say makbuz, fatura, receipt, invoice, "öde", "ödeme yap" or "pay now" (a test checks the texts); the words are **ödeme**, **Ödendi**, **Ödenmedi**, **Geç ödendi**, **Aidat gir**, **İptal edildi**. "Kayıt" and "Kaydı yok" are not used: they read as if the student were not registered (owner, 2026-12-27). "Ödeme tarihi" (paid-on day) is the label of the date field, like in the Excel file.

Routes:

| Route | What |
|---|---|
| `/panel/courses/:id/dues` | the course tab: every student with their periods, one Kaydet, Excel; `?student=` (first and marked) and `?period=` (per-term and per-lesson courses), `&end=` (the last day of a term) in the address |
| `/panel/courses/:id/dues/:duesId` | one record: details, Düzelt, İptal et |
| `/panel/dues` | the menu page: Ödenmeyenler and Ödemeler, Excel for all courses; `?tab=payments&course=&from=&to=&q=&sort=&page=` in the address |

Who: owner and staff of the kurum (the API says 403 to everyone else). Code: `src/views/panel/course/CourseDuesTab.vue`, `CourseDuesRecordTab.vue`, `src/views/panel/DuesView.vue`, `src/components/panel/dues/` (`DuesStudentRow`, `DuesLessonDate`, `DuesFields`, `DuesReminder`, `DuesWindow`, `DuesPlanNotice`), `src/components/panel/student/StudentDues.vue`, the shared `src/components/panel/ExportForm.vue`, `src/api/dues.ts`, and the pure helpers `src/panel/duesEntry.ts`, `duesPeriod.ts`, `duesForm.ts`, `useDuesFields.ts`, `duesErrors.ts`.

## 1. The plan gate

Entitlement `DUES` (Pro, also in its free month; not Starter, not even in its free month), read with `useDuesPlan()` (`useFeaturePlan('DUES')` in `src/panel/studentPlan.ts`); enforcement off counts as Pro.

- **Reads stay open:** the list, one record, the history, the totals and the Excel files (they need `EXPORT_EXCEL`, which every plan has). After a downgrade the old records can still be read and downloaded.
- **Without the entitlement:** a calm notice ("Aidat kaydı Profesyonel planda. ...", link to Üyelik); no **Aidat gir**, nothing to tick, no **Düzelt**, no **İptal et**. The lists stay readable.
- A 403 `PLAN_FEATURE_NOT_INCLUDED` that still comes is said in words (inside the open form, or at the top).

## 2. The course tab: entering payments

```
Aidat                                                   [Excel'e aktar]
( Ödeme hatırlatması: its own card, section 2a )

Ödenen dönemleri işaretleyin...                              [ ] Hepsini seç
[Tüm öğrenciler v]                                            [Ad: A–Z v]
[Öğrenci adına göre ara                                                              ] [o]

        < Önceki dönemler  Temmuz 2026 – Aralık 2026  Sonraki dönemler >
Öğrenci        Temmuz    Ağustos   Eylül     Ekim      Kasım        Aralık 2026
Ayşe Yılmaz    Ödendi    Ödendi    Ödendi    Ödendi    [ ] Ödenmedi [x] Seçildi
1.200 TL       Tutar [1200]   Ödeme tarihi [27 Aralık 2026]   Not (isteğe bağlı) [      ]
                                  < 1 >

2 öğrenci, 3 dönem, toplam 3.600 TL    Vazgeç  [Kaydet]
```

- **A table** (owner, 2026-12-27; before, every student was a block of chips): one line per student, one column per period. **Ödendi** links to its record, **Ödenmedi** has a tick box, a coming period says **Gelecek** (it can be paid early), "–" means the student was not in the course then. Data: `GET .../dues/students` (doc 33 section 8c).
- **Which term** (PER_TERM, owner 2026-12-27): two selects in the filter line after "Tüm öğrenciler" (owner 2026-12-28), **Başlangıç** and **Bitiş** (whole months, at most 24); moving the start keeps the length. A term reads as its months ("Mart – Mayıs 2026"). There is no term name. A term that shares a month with a recorded one of the same student is refused by the API. PER_SESSION: one lesson date ("Ders: 14 Aralık 2026", `DuesLessonDate.vue`) at the same place. Both stay when the list is narrowed to nothing and while another period loads; without a student in the course they show only when a period is in the address.
- **Columns:** fixed groups of six from the oldest period (`SHOWN_COLUMNS`; ten periods are six and four), opened on the group with today's period; **Önceki dönemler** and **Sonraki dönemler** sit right beside the range they move, and unpaid periods in earlier groups are counted under the table. YEARLY: a column per year in which the student's own twelve months start, with the months in the cell. PER_TERM and PER_SESSION have no calendar: the chosen term or lesson (in `?period=`) is the one column. ONE_TIME has the column "Tek seferlik". On a phone each student is a card.
- **Ticking** opens the amount (filled with the student's own price; the same for every ticked period of that student), the payment date and a note. **Ödeme tarihi** is per student (owner, 2026-12-27; before, one date for everybody): default today, not after today, the same for all ticked periods of that student. One student alone can be ticked and saved. An amount that was not changed is not sent, so the API fills it. It takes "1250,50", "1250.50", "1.250,50", "1.800".
- **Hepsini seç** (a box at the right of the intro line) ticks every unpaid period on screen, not the coming ones; unticked, it clears them. It never reaches another page of the list or other periods; with more pages it reads **Bu sayfadakileri seç**. A student's amount, payment date and note are saved with each of their chosen periods.
- **One Kaydet** in a bar that stays in view: students, periods and the sum. One `POST /multi-period` per student (all or nothing for that student; ONE_TIME uses `POST /dues`). A student that is refused stays ticked with the reason in the row and the others are saved; an error that is not about the student (plan, connection) stops the run. A period somebody else entered meanwhile is no longer ticked after the reload.
- **Yalnızca ödenmeyenler** keeps the students with an unpaid period in the columns on screen. It and the search work on the loaded list; the pages too, and what is ticked on another page stays ticked.
- **Free courses:** the tab says "Bu kurs ücretsiz" and lists the old payments (`GET .../dues`); nothing can be entered.
- **Excel'e aktar:** the shared form (`ExportForm.vue`): from (default the first of this month), optional to, the KVKK tick, **İndir**.

### 2a. Payment reminder (Ödeme hatırlatması)

Its own card above the entry card (owner, 2026-12-27), only for a paid course with the MONTHLY billing period (not yearly, per-term, per-session, one-time or free). The value comes from `reminder` on `GET .../dues/students`; changes go to `PUT` / `DELETE .../courses/{courseId}/dues/reminder` (`src/components/panel/dues/DuesReminder.vue`).

- A **switch** (`SwitchField`, `role="switch"`, named by the title) with the title "Ödeme hatırlatması" on the left and the switch on the right, above the card (2026-12-12; the "Kapalı" text and the Aç / Kapat / Vazgeç buttons are gone). Turning it on shows two selects (1 to 31, default 1 and 5) with **Kaydet** on the line under them; nothing is saved until Kaydet. Turning it off while a reminder is saved calls DELETE at once ("Hatırlatma kapatıldı."); turning it off before saving just closes the selects.
- One help line: students get a reminder on the first day of the range and, with no payment recorded, on its last day. A day past the month end means its last day (the API clamps).
- A start day after the end day is blocked in the browser (no request). `DUES_REMINDER_MONTHLY_ONLY`, `VALIDATION_FAILED` and `PLAN_FEATURE_NOT_INCLUDED` are said in our own words.
- Without the `DUES` entitlement (or for a read-only person) the switch is disabled and the section only says what is set.

### 2b. Payment dates (Ödeme tarihleri), one-time courses

A card with the same switch, only for a paid course with the ONE_TIME billing period (owner, 2026-12-27; `DuesWindow.vue`, `paymentWindow` of `GET .../dues/students`, `PUT` / `DELETE .../dues/payment-window`, doc 33 section 18). Turning it on shows one date range with **Kaydet**; turning it off removes the dates at once. Before the first day nobody is listed in Ödenmeyenler; a payment after the last day has the Ödeme durumu **Geç**. No reminder is sent for these dates.

## 3. One record `/dues/:duesId`

Details: Öğrenci (link), Kurs, Dönem in words ("Tek seferlik" for ONE_TIME), Tutar (with "Farklı tutar girildi. Ödeme girilirken ücret 1.200 TL idi."), Ödeme tarihi, Not, Durum, Kaydeden and when, Son düzenleyen (only when edited), and for a cancelled record İptal nedeni, İptal eden and when. A deleted account shows "silinmiş hesap". The back link returns to the course tab with this student first.

- **Düzelt** (`PUT`, with `version`): amount (always open), paid-on day, note. The period, student and course cannot change. The answer replaces the page; "Ödeme düzeltildi."
- **İptal et** (`POST .../cancel`, with `version`): the reason is required (up to 500 characters). The button first checks the reason, then the ConfirmDialog asks once: "Ödeme iptal edilsin mi?" / "Ödeme iptal edilir; geçmişte görünmeye devam eder." (no "cannot be undone" line: the period can be recorded again). The record stays as **İptal edildi**; the forms go away.
- **No delete.** Records are never deleted by the kurum.
- **Conflicts:** 409 `STALE_VERSION` reloads the record and says "Bu kaydı başka biri değiştirmiş. Son hâli yüklendi; değişikliklerinizi yeniden yapın." (typed changes are not kept, like Yoklama); 409 `DUES_CANCELLED` (cancelled meanwhile) reloads and says so.
- Read only without the plan; 404 says "Kayıt bulunamadı".

## 4. The menu page `/panel/dues`: only shows

- **Aidat gir** at the top (only with the plan): goes to the Aidat tab of the course; with more than one paid course it first asks which one.
- **Which list:** a select right after "Tüm kurslar", without counts; on a phone it is behind the funnel with the other filters.
- **Ödenmeyenler** (default, `GET /dues/status?overdueOnly=true`): one row per student and course whose period of today has no payment: Öğrenci, Kurs, Ödenmeyen dönem, Son ödenen dönem, Ücret and **Aidat gir**, which opens the course tab with that student first. Plain text under the table, outside the card, at the left of the line whose middle is the pager: Öğrenci (each once) and Bekleyen toplam. Only the period is said, no due day beside it (owner 2026-12-27: everything in this list is unpaid anyway). Filters: Kurs, name search. Sırala: son ödeme (oldest first by default), ad, kurs, tutar.
- A month appears here only when it has begun: January's payments are not "unpaid" in December. A one-time course is listed until it is paid (from the first payment date on, when dates are set); a per-term course says "Dönemlik" until a term is entered for the student's enrolment (a second term is not known, so it is not asked for). A **per-lesson course** (owner 2026-12-27) is listed while a past lesson has no payment: the red label is the first unpaid lesson ("06.12.2026 dersi") with "ve 2 ders daha" under it when there are more (owner 2026-12-28), and Aidat shows the whole open amount with "3 × ₺20" below. The API works the lessons out from the course's program and the yoklama (kursbul-api doc 33, section 8a).
- A student who skipped an older month but paid the current one is not listed either (the API looks at the period of today); the course tab shows the gap.
- **Ödemeler** (`GET /dues/records`): one row per payment, so a student is there once for every month paid: Öğrenci, Kurs, Dönem (link to the record), Ödeme tarihi, Ödeme durumu, Tutar. **Ödeme durumu** says Zamanında or Geç from the API's `paidLate`, and "–" when it is null: a term, or a one-time course without payment dates (doc 33 section 8b). The same line says Ödeme sayısı and Toplam. Filters: Kurs, a range of payment dates (`?from=&to=`; every kind of payment answers it; it replaced the Dönem select on 2026-12-27), name search. Sırala: tarih, the payment date (newest first by default), tutar, ad.
- The filters work at once; there is no Göster. Everything is in the address. `LIST_SIZE` rows a page.
- **Excel'e aktar** for all courses (`/dues/export`).
- An info box says that payments are entered in the Aidat tab of the course (only with the plan).
- Removed on 2026-12-27: the totals per period and per course, the list of paid courses.

## 5. Decisions where the spec was silent

- **`formatLira`** now writes two decimals for any non-whole amount ("1.250,50 TL"; before it wrote "1.250,5 TL", against its own comment); whole amounts stay "1.800 TL". This touches the other screens that show prices.
- **No new flash keys:** after a write the page stays where it is and shows the message at the top.
- **Amount parsing** (`parseAmount`): with both marks the last one is the decimal mark; one mark followed by exactly three digits is a thousands mark ("1.800" and "1,800" are 1800); at most two decimals; above 0, at most 1 000 000.
- **A free course** shows the note and lists its old records (2026-12-10; before, the API answered `DUES_COURSE_FREE` and they showed only in the student history and the Excel file).

## 6. The student page

The "Aidat" section of `/panel/students/:id` (`StudentDues.vue`) lists `GET /students/{studentId}/dues`: newest period first, 10 a page (`?page=`, `PagerNav`), cancelled records too (grey, "İptal edildi"). Each row: the course (link to the record at `/panel/courses/:courseId/dues/:duesId`), the period in words, the amount, "Ödeme tarihi ...", the status. A read, open on every plan. Empty: "Bu öğrenci için aidat kaydı yok."

## 7. API gaps and notes

- Closed 2026-12-10: the list of a course that became free, `periodLabels` on the multi-period route, the per-course totals, the documented skip reasons and the paid-until / overdue view (`GET /dues/status`).

**Owner UI fixes (2026-12-18):** "Excel'e aktar" sits at the right of the title; on the course's Aidat and Yoklama tabs it sits in the heading row at the right.

**Owner 2026-12-27, a course's Aidat table:** a paid cell is only the word (no tick), the student a link came for has a soft tint over the whole row (no coloured edge), the header is a tinted band, and "Bu dönem: ..." with "Önceki dönemlerde n ödenmemiş var" stands under the table as plain text beside the centred pages.
