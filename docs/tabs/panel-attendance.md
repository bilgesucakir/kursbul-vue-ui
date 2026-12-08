# Tab: Yoklama (attendance, course tab)

**Used by:** [provider side](../sides/provider.md) only. A tab of one course, after Üyeler and before Kurs alanı. **UI 12b** of club management (API doc 32, plan in doc 29 section 5). Aidat (12c) and Malzeme (12d) come later.

API (docs in the API repo): doc 32 (attendance), doc 30 (students and the enrolment that makes the roster), doc 24 (Excel exports, KVKK flag), doc 27 (entitlement `ATTENDANCE`), doc 29 section 5 (screens).

Routes (children of the course page, so the course header and tabs stay):

| Route | What |
|---|---|
| `/panel/courses/:id/attendance` | the list, `?from=&to=&page=` in the address; **Yoklama al**, **Excel'e aktar** |
| `/panel/courses/:id/attendance/new` | take a yoklama |
| `/panel/courses/:id/attendance/:sessionId` | open and correct one, delete |

Who: owner and staff of the kurum (the API says 403 to everyone else). Code: `src/views/panel/course/CourseAttendanceTab.vue` (list), `CourseAttendanceFormTab.vue` (new and open), `src/components/panel/attendance/` (`AttendanceRoster`, `AttendanceExport`, `AttendancePlanNotice`), `src/panel/attendanceTime.ts`, `attendanceForm.ts`, `src/api/attendance.ts`, `src/api/download.ts`.

## 1. The plan gate

Entitlement `ATTENDANCE` (Pro and the free period; not Starter). It is read from the same membership call as the student screens (`useAttendancePlan()` in `src/panel/studentPlan.ts`, which is now `useFeaturePlan(key)` with `useStudentPlan()` on top of it); enforcement off counts as Pro.

- **Reads stay open:** the list, one yoklama (read only) and the Excel file. The export is a read for the API too (it needs `EXPORT_EXCEL`, which every plan has), so after a downgrade the old attendance can still be downloaded.
- **Without the entitlement:** a calm notice ("Yoklama Profesyonel planda. ...", link to Üyelik); no **Yoklama al**, no **Kaydet**, no **Sil**, no helpers, the ticks and the date and time are disabled, notes stay readable. `/attendance/new` shows the notice and no form.
- A 403 `PLAN_FEATURE_NOT_INCLUDED` that still comes (the plan changed since the page loaded) is said in words at the top.

## 2. The list

```
Yoklama                                          [Yoklama al]  [Excel'e aktar]
Başlangıç tarihi [        ]  Bitiş tarihi [        ]   [Süz]
─────────────────────────────────────────────────────────────────────────────
9 Mart 2026 18:00                      Gelen 12   Gelmeyen 3
Oluşturan: Ece Hoca   Düzenleyen: Can Hoca
...
Önceki 1 2 Sonraki
```

- Newest first, 20 a page (`PagerNav`, `?page=`), the date range in the address (`?from=&to=`; both days included). A range that runs backwards is refused under the field before asking.
- Each row: the date as a long Turkish date (the link to the yoklama), the time `HH:mm` (seconds only when they are not zero), **Gelen x** and **Gelmeyen y** as two separate pieces (no dot), who created it and, when it was corrected later by someone, who edited it. A deleted account shows "silinmiş hesap".
- Empty: "Henüz yoklama alınmamış", why, and **Yoklama al** (not for a person without the plan; they read "Bu kurs için kayıtlı yoklama yok."). Empty with a filter: "Bu tarihlerde yoklama yok" and a clear button.

## 3. Yoklama al `/attendance/new`

- **Tarih** and **Saat** (the browser's date and time fields), now on the Turkish clock to the minute, `max` is one day ahead. Under them **Ders saatleri**: small secondary buttons from the course's schedule slots, today's lessons first, then the most recent past ones (up to six days back, at most four buttons). A button sets both fields.
- **Changing the date or the time** (the field's `change`) loads the roster again (`GET /roster?at=`). Ticks and notes of students that are still on the new list stay; others go; new ones come unticked. A failed reload says so with a retry; the old list stays.
- **The list:** one row per student, the whole row is the label of a checkbox and at least 44px tall (one column; works at 375px). Tick = came. A passive student shows the word "Pasif". An unticked row shows an optional **Not** field (max 500, hint once above the list: "Sağlık bilgisi yazmayın."). **Hepsini işaretle** and **Hiçbirini** above the list.
- **Counter** "Gelen x  Gelmeyen y" in a sticky bar at the bottom with **Kaydet** (a live region, so a screen reader hears the change).
- **Empty roster** ("Bu günde kayıtlı öğrenci yok"): says no student was enrolled on that day and links to the **Üyeler sekmesi**. **Kaydet** is disabled (a yoklama with nobody in it is of no use).
- **Kaydet** → `POST` with `heldAt` and every row; on success the yoklama's page opens with "Yoklama kaydedildi." (a flash key, `attendanceSaved`).
- A time the client already knows is wrong (empty, not a real day, 2000 or earlier, more than one day ahead) is said under the time field and nothing is sent. The API's 400 `ATTENDANCE_TIME_INVALID` lands in the same place.
- 409 `ATTENDANCE_ALREADY_EXISTS` is said under the time field; the screen then asks the list for that day (`from=to=day`, 100 rows) and, when it finds the yoklama with the same second, adds the link "Aynı saatteki yoklamayı aç". When it cannot find it (list failed, more than 100 that day) only the message shows.

## 4. One yoklama `/attendance/:sessionId`

Same screen, filled from `GET`: date, time (with seconds when it has some, so they are not lost), the ticks, the notes, the counter, "Oluşturan" and "Düzenleyen". **Kaydet** → `PUT` with `version`, `heldAt` and all rows; the answer replaces the form and "Yoklama kaydedildi." shows. Changing the time here does **not** reload the roster (decision below).

- 409 `STALE_VERSION`: the latest version is loaded and the screen says "Bu yoklamayı başka biri değiştirmiş. Son hâli yüklendi; değişikliklerinizi yeniden yapın." (the typed changes are not kept).
- 409 `ATTENDANCE_ALREADY_EXISTS`: as above.
- **Sil** (below the form, red) opens the ConfirmDialog: "Yoklama silinsin mi?", "10 Mart 2026 saat 15:30 tarihli yoklama ve içindeki işaretlemeler silinir." and "Bu işlem geri alınamaz."; after deleting the list opens with "Yoklama silindi." Only deleting asks "are you sure".
- 404: "Yoklama bulunamadı".

## 5. Excel'e aktar

A secondary button on the list opens a small form below the header (`aria-expanded`): **Başlangıç tarihi** (needed; this month's first day by default), **Bitiş tarihi** (optional, today by default; empty means that one day), at most 366 days, and the KVKK tick that must be ticked: "Dosyada çocukların adları ve sizin yazdığınız notlar var. İndirdikten sonra bu verilerden siz sorumlusunuz (KVKK) ..." (doc 24: the kurum becomes the data controller of the file). **İndir** → `GET .../attendance/export?from=&to=&acknowledgeKvkk=true`.

- The file is fetched with the token in the `Authorization` header (never in the address), turned into a Blob, saved through a temporary object URL and an `<a download>` click, and the URL is revoked one second later. The file name comes from `Content-Disposition` (cut down to `A-Z a-z 0-9 . _ -`), with a fallback. The helper is `downloadFile(path, fallbackName)` in `src/api/download.ts` on top of `apiFile` in `src/api/client.ts`, so Aidat (12c) and Malzeme (12d) reuse it. The request asks `Accept: */*`.
- Result at the top: "kursbul-...xlsx dosyası indirildi." (the name has no student data).
- Client checks first: start missing, end before start, more than 366 days, tick missing. Then the API's 400 `EXPORT_RANGE_INVALID`, `EXPORT_TOO_LARGE` (more than 50 000 rows) and `KVKK_ACKNOWLEDGEMENT_REQUIRED` are said in words; a 429 says "Bir saatte en çok 30 dosya indirebilirsiniz." (the shared 30 exports an hour per account).
- The file is Turkish only (sheet `Yoklama`: Tarih, Saat, Öğrenci, Durum with Geldi / Gelmedi, Not; sheet `Bilgi`), whatever the language of the page.

## 6. The student page

`/panel/students/:id` has no attendance history (the API has no per-student attendance endpoint). Under **Yoklama** the page lists each of the student's courses (once per course, open or ended enrolment) with the link **Yoklama** to that course's Yoklama tab, and one sentence that the full history per student comes in a later step. It fetches no yoklama.

## 7. Decisions (the spec was silent)

- **A new yoklama starts with nobody ticked.** The coach ticks who came; unlisted means absent in the API anyway. **Hepsini işaretle** is one tap for a full class.
- **Notes:** the API allows a note for a present student too; the screen shows the Not field for **unticked rows only**. A note typed for a row stays in memory when the row is ticked (it comes back when unticked) but **only notes of unticked rows are sent**, trimmed, blank ones left out. A note saved on a present student by another client (the iOS app, later) is dropped when the yoklama is saved here. Listed as an API gap below.
- **Time zone:** the person picks Turkish date and time; `heldAt` is the ISO instant with `Z`. Turkey is UTC+3 all year with no daylight saving, so `src/panel/attendanceTime.ts` adds or subtracts a fixed three hours (pure, tested, independent of the browser's time zone). The API's `heldDate` and `heldTime` fill the open yoklama, so no conversion happens on the way in.
- **Future limit:** the client refuses a time more than 24 hours after now and anything on or before 2000-01-01 (same as the API); the date field also has `max` of tomorrow.
- **Editing the time of an open yoklama does not reload the roster.** The API keeps the entries that are already in the yoklama and adds roster students that are left out as absent; so changing the day cannot lock or lose anyone. A student who is not enrolled on the new day and is not in the yoklama cannot be added from here.
- **Reloading the roster on change** uses the `change` event of the date and time fields (when the value is committed), not every key.
- **Seconds** are kept (the API keeps them) but not asked for: the time field has minute steps unless the yoklama already has seconds.
- **Suggestions** look back at most six days and show four buttons at most; the label is "Bugün 19:00" or the weekday and time ("Pazartesi 18:00").
- **Archived and draft courses** can take yoklama (the API does not check the course status).
- **Export placement:** on the list tab, behind a button, so the page stays calm; it is open to every plan.
- **Page message:** results of the export and the saved and deleted messages use the page message at the top (no toasts).

## 8. API gaps

- No per-student attendance endpoint (the veli side, `GET /accounts/{accountId}/students/{studentId}/attendance`, and a provider-side history per student are not built), so the student page only links to the course tabs.
- No provider-wide attendance export across courses (doc 32 section 5 says it is not built).
- The list cannot be searched by student, and there is no summary (rates, counts per student).
- Finding the existing yoklama after `ATTENDANCE_ALREADY_EXISTS` uses the list of that day (100 rows); a lookup by `heldAt` would be exact.
- A present student's note cannot be edited in the web screen (shown for unticked rows only); it is dropped on save (section 7).

## 9. Tests

`src/panel/attendanceTime.test.ts` (conversion both ways, midnight and year borders, no daylight saving, the future limit, suggestions), `attendanceForm.test.ts` (counts, tick all, merge on a new day, what is sent, checks), `src/api/attendance.test.ts` (paths, query, export address), `src/api/download.test.ts` (Authorization header, no token in the address, file name, revoke, errors), `src/views/panel/attendanceViews.test.ts` (list, new, one yoklama, plan gate, export with a mocked `fetch`), `studentViews.test.ts` (the links), `errorCodes.test.ts` (the new codes in both languages), `studentPlan.test.ts`.
