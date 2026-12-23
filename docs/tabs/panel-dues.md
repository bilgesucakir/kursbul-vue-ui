# Tab: Aidat (dues; a course tab and a panel menu page)

**Used by:** [provider side](../sides/provider.md) only. **UI 12c** of club management (API doc 33, plan in doc 29 section 4). Two places: the **Aidat** tab of one course (after Yoklama, before Kurs alanı) and the panel menu page **Aidat** (after Öğrenciler). The student page also shows the history (section 6). Built 2026-12-08, not yet browser-checked.

API (docs in the API repo): doc 33 (dues), doc 30 (the enrolment that says who is asked, `personalAmount`, first aidat period), doc 24 (Excel exports, KVKK flag), doc 27 (entitlement `DUES`), doc 29 section 4 (screens and wording).

**Kursbul only records.** An aidat record says "this student paid this period of this course, this amount, on this day". Nothing is charged, nothing is a debt, no reminders, no automatic records, no part payments, no payment links. The screens never say makbuz, fatura, receipt, invoice, "öde", "ödeme yap" or "pay now" (a test checks the texts); the words are **kayıt**, **Ödendi**, **Ödendi olarak kaydet**, **Kaydı yok**, **İptal edildi**. "Ödeme tarihi" (paid-on day) is the label of the date field, like in the Excel file.

Routes:

| Route | What |
|---|---|
| `/panel/courses/:id/dues` | the course tab: period, records, students with no record, quick record, bulk, several periods, Excel; `?period=` in the address |
| `/panel/courses/:id/dues/:duesId` | one record: details, Düzelt, İptal et |
| `/panel/dues` | the menu page: totals, the paid courses, Excel for all courses; `?from=&to=&courseId=` in the address |

Who: owner and staff of the kurum (the API says 403 to everyone else). Code: `src/views/panel/course/CourseDuesTab.vue`, `CourseDuesRecordTab.vue`, `src/views/panel/DuesView.vue`, `src/components/panel/dues/` (`DuesPeriodPicker`, `MonthSelect`, `DuesFields`, `DuesQuickForm`, `DuesMultiForm`, `DuesPlanNotice`), `src/components/panel/student/StudentDues.vue`, the shared `src/components/panel/ExportForm.vue`, `src/api/dues.ts`, and the pure helpers `src/panel/duesPeriod.ts`, `duesForm.ts`, `useDuesFields.ts`, `duesErrors.ts`.

## 1. The plan gate

Entitlement `DUES` (Pro, also in its free month; not Starter, not even in its free month), read with `useDuesPlan()` (`useFeaturePlan('DUES')` in `src/panel/studentPlan.ts`); enforcement off counts as Pro.

- **Reads stay open:** the list, one record, the history, the totals and the Excel files (they need `EXPORT_EXCEL`, which every plan has). After a downgrade the old records can still be read and downloaded.
- **Without the entitlement:** a calm notice ("Aidat kaydı Profesyonel planda. ...", link to Üyelik); no **Ödendi**, no **Birkaç dönem**, no checkboxes, no **Seçilenleri ödendi olarak kaydet**, no **Düzelt**, no **İptal et**. The list and the "Kaydı yok" rows stay.
- A 403 `PLAN_FEATURE_NOT_INCLUDED` that still comes is said in words (inside the open form, or at the top).

## 2. The course tab

```
Aidat                                                   [Excel'e aktar]
Burada yalnızca kayıt tutulur: ...
[Önceki]  Ay [Aralık v]  Yıl [2026 v]  [Sonraki]
Aralık 2026
2 öğrenci kayıtlı, toplam 2.700 TL
[ ] Yalnızca kaydı olmayanlar

Kayıtlı olanlar
Ayşe Yılmaz   ✓ Ödendi   1.200 TL
Ödeme tarihi 3 Aralık 2026
Can Kaya      ✓ Ödendi   1.500 TL  [farklı tutar]
Eda Çelik     x İptal edildi (grey)   1.200 TL

Kaydı olmayanlar                                [Hepsini seç]
[ ] Ad Demir   o Kaydı yok
Ücret 1.200 TL              [Ödendi]  Birkaç dönem
─ 2 öğrenci seçili   Ödeme tarihi [ ]   [Seçilenleri ödendi olarak kaydet]
```

- **Period picker** follows `billingPeriod` of the course (doc 33 section 1): MONTHLY a month and year select with **Önceki** / **Sonraki** (one month); YEARLY the start month of the twelve months (month and year select, the buttons step twelve months), said as "Mart 2026 - Şubat 2027"; PER_TERM a start date plus an optional term name ("Güz dönemi", up to 60 characters, sent as `periodLabel` when recording, shown as "Güz dönemi (14 Eylül 2026)"); PER_SESSION a lesson date; ONE_TIME no picker, only the note "tek seferlik". The period is in the address (`?period=yyyy-MM-dd`); without it the API reads the period of today and its `reference` is shown. Periods before 2000 or more than 24 months ahead are not offered (the buttons stop, a typed date says why); the API stays the last word (400 `DUES_PERIOD_INVALID`).
- **Free courses** (no price, 2026-12-10): the tab says "Bu kurs ücretsiz", that no new records are taken, links to Program ve ücret, and lists the old records of the course (the API answers 200 with `courseFree: true`, all records newest first, no period, nothing to record): cancelled ones too, no "Ödendi", no checkboxes, no period picker. "Bu kurs için kayıtlı aidat yok." when there are none.
- **Header line** "x öğrenci kayıtlı, toplam y TL" from `recordedCount` and `recordedTotal` (cancelled records are not counted by the API).
- **Recorded rows:** name (link to the record), **Ödendi** (check icon) or **İptal edildi** (grey, cross icon; the whole row is grey), amount, "Ödeme tarihi ...", a small "farklı tutar" mark when `differentAmountEntered` (its title says the price at the time), the note. Cancelled rows stay visible and are not counted.
- **Not-recorded rows** (computed by the API): name, "Pasif" when passive, **Kaydı yok**, "Ücret 1.200 TL" (the `prefillAmount`; "(kişisel ücret)" when the student has a personal amount; "Ücret yok" if none), and for a yearly course the student's own twelve months.
- **Filter** "Yalnızca kaydı olmayanlar" (local, hides the recorded block).
- **Quick record:** **Ödendi** opens a small form under the row: "Kaydedilecek tutar: 1.200 TL" (the pre-fill), **Farklı tutar gir** reveals the amount field (it takes "1250,50", "1250.50", "1.250,50", "1.800", "1800 TL"), the paid-on day (default today on the Turkish clock, not after today), an optional note ("Sağlık bilgisi yazmayın."), **Kaydet** / **Vazgeç**. With the amount field closed no `amount` is sent and the API pre-fills. **Who pre-fills** (doc 33 section 3): the API does, with the enrolment's `personalAmount`, else the course's regular price, never the İndirim; the screen shows the `prefillAmount` of the row and, only when the API gives none, the personal amount or the course price. `differentAmountEntered` is computed by the API; the form only says beforehand that the amount differs.
- **Period of a request:** the row's own `periodStart` (a yearly course has a window per student), else the period on screen.
- **Bulk:** a checkbox per not-recorded row (the whole name is the label), **Hepsini seç**, and a bar at the bottom with "n öğrenci seçili", the paid-on day and **Seçilenleri ödendi olarak kaydet** (`POST /bulk`; each student gets their own pre-fill). The answer's `skipped` are listed under "Atlanan öğrenciler" with name and reason in words ("Bu dönem için zaten kayıt var."). A yearly course is sent in groups with the same period start (one request per group).
- **Birkaç dönem** (several periods for one student, `POST /multi-period`, up to 36): MONTHLY and YEARLY add a run ("İlk dönem", "Kaç dönem", **Art arda ekle**: consecutive months or years) and every billing period can add one period at a time (**Dönemi ekle**); the chosen periods are listed in words, each with **Çıkar**; the amount follows the student's own price unless **Farklı tutar gir** is used (then it is the same for every period); one paid-on day and note. All or nothing (the API). Not shown for ONE_TIME.
- **After a write:** a message at the top ("Ad Soyad için kayıt eklendi."), the list is read again. A refusal is said inside the open form; 409 `DUES_ALREADY_RECORDED` also reloads the list (somebody was faster).
- **Excel'e aktar:** the shared form (`ExportForm.vue`, also used by Yoklama): from (default the first of this month), optional to (default today, at most 366 days), the KVKK tick, **İndir**. File name from the API (`kursbul-<course>-aidat-<from>-<to>.xlsx`); the request goes with the Authorization header and is saved from a temporary object URL.

### 2a. Payment reminder (Ödeme hatırlatması)

A small section above the period picker, only for a paid course with the MONTHLY billing period (not yearly, per-term, per-session, one-time or free). The value comes from `reminder` on the dues list (`GET .../dues`); changes go to `PUT` / `DELETE .../courses/{courseId}/dues/reminder` (`src/components/panel/dues/DuesReminder.vue`).

- A **switch** (`SwitchField`, `role="switch"`, named by the title) with the title "Ödeme hatırlatması" on the left and the switch on the right, above the card (2026-12-12; the "Kapalı" text and the Aç / Kapat / Vazgeç buttons are gone). Turning it on shows two selects (1 to 31, default 1 and 5) with **Kaydet**; nothing is saved until Kaydet. Turning it off while a reminder is saved calls DELETE at once ("Hatırlatma kapatıldı."); turning it off before saving just closes the selects.
- One help line: students get a reminder on the first day of the range and, with no payment recorded, on its last day. A day past the month end means its last day (the API clamps).
- A start day after the end day is blocked in the browser (no request). `DUES_REMINDER_MONTHLY_ONLY`, `VALIDATION_FAILED` and `PLAN_FEATURE_NOT_INCLUDED` are said in our own words.
- Without the `DUES` entitlement (or for a read-only person) the switch is disabled and the section only says what is set.

## 3. One record `/dues/:duesId`

Details: Öğrenci (link), Kurs, Dönem in words ("Tek seferlik" for ONE_TIME), Tutar (with "Farklı tutar girildi. Kayıt sırasındaki ücret 1.200 TL idi."), Ödeme tarihi, Not, Durum, Kaydeden and when, Son düzenleyen (only when edited), and for a cancelled record İptal nedeni, İptal eden and when. A deleted account shows "silinmiş hesap". The back link returns to the list at the record's period.

- **Düzelt** (`PUT`, with `version`): amount (always open), paid-on day, note. The period, student and course cannot change. The answer replaces the page; "Kayıt düzeltildi."
- **İptal et** (`POST .../cancel`, with `version`): the reason is required (up to 500 characters; "Sağlık bilgisi yazmayın."). The button first checks the reason, then the ConfirmDialog asks once: "Kayıt iptal edilsin mi?" / "Kayıt iptal edilir; geçmişte görünmeye devam eder." (no "cannot be undone" line: the period can be recorded again). The record stays as **İptal edildi**; the forms go away.
- **No delete.** Records are never deleted by the kurum.
- **Conflicts:** 409 `STALE_VERSION` reloads the record and says "Bu kaydı başka biri değiştirmiş. Son hâli yüklendi; değişikliklerinizi yeniden yapın." (typed changes are not kept, like Yoklama); 409 `DUES_CANCELLED` (cancelled meanwhile) reloads and says so.
- Read only without the plan; 404 says "Kayıt bulunamadı".

## 4. The menu page `/panel/dues`

- **Totals** (`GET /dues/totals`): a plain table, no chart: Dönem, Kayıt sayısı, Toplam, one row per billing period and period start (oldest first, "Tek seferlik" for ONE_TIME) and a "Genel toplam" row. "Kayıtlar ödeme tarihine göre sayılır. İptal edilen kayıtlar toplamlara girmez." Filter: from, to, course (the paid courses). The range is in the address (`?from=&to=&courseId=`); without it the default is 1 January of this year to today (the API's own default). A range that runs backwards is refused under the field; the API's 400 `INVALID_PERIOD` (before 2000, over 1830 days) is said in its own words. The table scrolls sideways on a narrow screen instead of squeezing.
- **Ücretli kurslar:** the paid courses (not free, with a billing period; up to 100), each linking to its Aidat tab, with "Aylık, 1.200 TL". Free courses are left out.
- **Kurslara göre (2026-12-10):** when the counted records belong to more than one course, a second small table lists course (link to its Aidat tab), Kayıt sayısı and Toplam from `courses[]` of the totals (it follows the same range and course filter).
- **Ödeme durumu (2026-12-10, `GET /dues/status`):** one row per active student with an open enrolment in a course with aidat: Öğrenci (link), Kurs (link to its Aidat tab), "Şu güne kadar ödendi" (`paidUntil`, "Kayıt yok" when nothing is recorded) and a pill: **Gecikti** when the period of today has no record, **Ödendi** when it has, "–" for per-term and per-lesson courses (no calendar rule; a note says so). Filters: the chip "Yalnızca gecikenler" and a course select, kept in the address (`?overdue=1&statusCourse=`), 20 a page (`?page=`). Wording stays plain: it only says that a record is missing; nothing is a debt or a reminder, and Kursbul takes no payment. A read, open on every plan.
- **Excel'e aktar** for all courses (`/dues/export`): the same form with "Tüm kurslar".
- The page only reads, so it has no plan gate.

## 5. Decisions where the spec was silent

- **`formatLira`** now writes two decimals for any non-whole amount ("1.250,50 TL"; before it wrote "1.250,5 TL", against its own comment); whole amounts stay "1.800 TL". This touches the other screens that show prices.
- **No new flash keys:** after a write the page stays where it is and shows the message at the top.
- **Amount parsing** (`parseAmount`): with both marks the last one is the decimal mark; one mark followed by exactly three digits is a thousands mark ("1.800" and "1,800" are 1800); at most two decimals; above 0, at most 1 000 000.
- **A free course** shows the note and lists its old records (2026-12-10; before, the API answered `DUES_COURSE_FREE` and they showed only in the student history and the Excel file).
- **Yearly courses:** the period picker names the start month of the twelve months; the list shows what the API returns for the window that holds that month, and each row records with its own `periodStart`.
- **Term name** is kept on the screen only (not in the address) and is sent as `periodLabel` for PER_TERM records and bulk.
- **Multi-period for PER_TERM** (2026-12-10): each chosen term has an optional "dönem adı" field (60 characters); the names are sent as `periodLabels`, parallel to `periods`, only when at least one is filled (blank entries are sent as empty). Other billing periods have no name field.
- **Skipped reasons:** the API now documents the enum `DuesSkipReason` (only `ALREADY_RECORDED`); any other value would read "Kayıt eklenmedi."

## 6. The student page

The "Aidat" section of `/panel/students/:id` (`StudentDues.vue`) lists `GET /students/{studentId}/dues`: newest period first, 10 a page (`?page=`, `PagerNav`), cancelled records too (grey, "İptal edildi"). Each row: the course (link to the record at `/panel/courses/:courseId/dues/:duesId`), the period in words, the amount, "Ödeme tarihi ...", the status. A read, open on every plan. Empty: "Bu öğrenci için aidat kaydı yok."

## 7. API gaps and notes

- Closed 2026-12-10: the list of a course that became free, `periodLabels` on the multi-period route, the per-course totals, the documented skip reasons and the paid-until / overdue view (`GET /dues/status`).
- The not-recorded rows carry `prefillAmount` and `personalAmount` but the course's price comes from the course; the screen reads the course price from the same answer (`priceAmount`) when a row has none.
- A yearly course has a window per student; the list for one chosen month is whatever the API computes for it. Whether `?period=` of a yearly course should name the course's own year, or each student's, is for the API side to confirm in the browser check.
- The multi-period route has no `periodLabel`.

**Review fixes (2026-12-11):** `/panel/dues`: the intro line ("Öğrencilerin ödemelerini buradan kaydedin…"), the Ödeme durumu intro and the "gecikme hesaplanmaz" note are removed. The Ödeme durumu filter is three single-choice chips, **Hepsi / Zamanında ödenenler / Gecikenler** (`?overdue=1` or `?paid=1`), with the Kurs select on the same row, right aligned. The API can only filter the overdue ones, so **Zamanında ödenenler** means "not overdue" and is filtered on the page the API sent (a page can be shorter than 20). The paid courses ("Aylık, 1.800 TL") are tinted rows. **Excel'e aktar** (green, download icon) sits under the tables, in the Aidat tab under the list. Table rows have a thin divider.

**Review fixes (2026-12-12):** the period picker, the summary and the lists of the course's Aidat tab sit in one `.surface` card under the reminder row. On `/panel/dues` the Göster button lines up with the bottom of the boxes, and the Ödeme durumu filter is a **Durum** select (Hepsi / Zamanında ödenenler / Gecikenler, same `paid` / `overdue` values) next to the Kurs select on one row, with a small gap under the heading.

**Owner UI fixes (2026-12-18):** `/panel/dues` uses the shared `PageHeader` with "Excel'e aktar" at the right of the title (the form opens under the header); the gaps between the sections, filters, table, pager and "Ücretli kurslar" use `--gap-section` / `--gap-block` / `--gap-head` (DESIGN.md section 4); the "Ödeme durumu" name column is "Ad soyad". On the course's Aidat and Yoklama tabs the Excel button sits in the heading row at the right.
