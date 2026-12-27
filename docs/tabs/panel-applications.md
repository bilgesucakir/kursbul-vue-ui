# Tab: Başvurular (panel applications)

**Built and browser-checked 2026-12-08.** Code: `src/views/panel/ApplicationsView.vue`, `ApplicationView.vue`, `course/CourseApplicationsTab.vue`, `src/components/panel/ApplicationList.vue`, `src/panel/applicationActions.ts`, `src/panel/applicationCount.ts`.

**Used by:** [provider side](../sides/provider.md) only (panel menu with the new-application count; phone tab "Başvurular"). The user side has [my-applications.md](my-applications.md) ("Başvurularım"). The same list also appears inside one course (Kurslar › course › Başvurular). **UI step 7.**

Routes: `/panel/applications`, one application `/panel/applications/:id`. API: doc 19 (`GET /providers/{id}/applications?courseId=&status=&page=`, `GET .../applications/{id}`, the action routes), doc 05 (rules).

## 1. List

```
Başvurular
Kurs: [Tüm kurslar v]
Yeni 5 · İnceleniyor 3 · Seçme 4 · Kabul 14 · Ret 2 · Tümü 28
Başvuran              Kurs                    Durum            Tarih
Elif Kaya             Kız Voleybol Okulu      ■ Yeni           bugün
Deniz Ak              Kız Voleybol Okulu      ■ Seçme 12 Ara   24 Aralık 2026
```

- **Yeni** = not yet opened by anyone in the kurum. Opening an application marks it seen for everyone; the menu count goes down. Who opened it is not stored. Its status does not change by opening.
- **Fits the panel, no side scroll (owner 2026-12-23):** the applicant name, age and course may wrap to two lines; status, date and the row action stay on one. Below the wide layout the row's Mesaj gönder shows only its icon (the name stays for screen readers).
- Default filter is **Yeni**, oldest first, so nobody waits longest.
- **Sırala:** en yeni / en eski, ada göre A–Z / Z–A, duruma göre (in the address with the filters; API `sort` needed).

## 2. One application

Left: the applicant (the person applied for, their age or grade, the account holder if different), every answer, the status history. Right column (or below on phones): the actions that fit the status, as in doc 19:

| Status | Actions |
|---|---|
| Yeni (`SUBMITTED`) | İncelemeye al · Seçmeye çağır (tryout courses) · Kabul et (no tryout) · Kabul etme |
| İnceleniyor (`IN_REVIEW`) | Seçmeye çağır · Kabul et · Kabul etme |
| Seçme (`TRYOUT_PENDING`) | Kabul et · Kabul etme (reason "Seçmeye gelmedi" etc.) |
| Kabul edildi (`ACCEPTED`) | Kurstan çıkar |

- **Opening an application marks it seen** but does not change its status; "İncelemeye al" is a choice.
- "Seçmeye çağır" asks date and time (future), place and a note; the person sees them.
- "Kabul etme" and "Kurstan çıkar" ask an optional reason and note, and say clearly that **the person will see them**.
- Every action sends `version`; a colleague's earlier change shows "Bu başvuru başka bir yönetici tarafından güncellendi." and the new state.
- "Mesaj gönder" opens or starts the thread with the applicant ([messages.md](messages.md)).
- **Health answers** (sports only: height, weight, support needs) are shown in their own block marked "Sağlık bilgisi", only while the applicant's consent holds; never exported (doc 24).

## 3. States

Empty: "Henüz başvuru yok. Yayında olan ve başvuru alan kurslarınıza gelen başvurular burada görünür."

## 4. As built (UI 7, 2026-12-08, browser-checked)

OWNER and STAFF are equal here.

- **List** `/panel/applications?course=&status=&sort=&page=`: course, status and sort are selects, all kept in the address (the defaults are left out). Status: Yeni (`unseen=true`, the default), Tümü and the 8 statuses. The default view is Yeni with sort "En eski"; choosing another status starts with that status's own sort (newest first). Rows show name, age (grade for Eğitim), course, the status word with a "Yeni" word while unseen, and the date. Paging; empty states for no new, no applications and no match. The menu count next to Başvurular (PanelLayout) is the unseen total (`unseen=true&size=1`), read again on every panel page change and after opening or answering an application.
- **Course tab** `/panel/courses/:id/applications`: the same list for one course (no course filter, no course column); the tab label shows the count of unseen applications ("Başvurular 3").
- **One application** `/panel/applications/:id`: applicant, guardian, notes, health block "Sağlık bilgisi" only when present, the dates as a short timeline (from the dates; no history endpoint) on the left; the actions on the right (below on phones). Opening it marks it seen for the whole kurum. The page reads the course too, to know `tryoutRequired`.
- **Actions** (each sends `version`): İncelemeye al; Seçmeye çağır (only when the course has tryouts; date and time on the Turkish clock via `attendanceTime.ts`, future only, place, note); Kabul et (creating the student and the course membership, docs 30/31; the success message says so); Kabul etme (optional reason and note, "Başvuran bu nedeni ve notu görür."); Kurstan çıkar (note, same warning, `ConfirmDialog`). `STALE_VERSION` reloads and says "Bu başvuru başka bir yönetici tarafından güncellendi."; `INVALID_STATUS_TRANSITION` reloads too. Accept has no capacity error in doc 19, so none is handled.
- **Not built:** a status history list (no endpoint; dates only), the course filter's search box (a select of up to 100 courses).

## 5. Mesaj gönder (UI 9)
On one application page, under the status: **Mesaj gönder** (secondary) while the application is SUBMITTED, IN_REVIEW, TRYOUT_PENDING or ACCEPTED (else hidden; an existing thread is found under Mesajlar). It opens a small dialog with one required textarea (trimmed, at most 2000), then `POST /providers/{id}/applications/{applicationId}/conversation` and on to `/panel/messages/:id`. The text lives only in the field. Refusals are said in words: APPLICATION_NOT_ACTIVE, CONVERSATION_BLOCKED, CONVERSATION_UNAVAILABLE, TOO_MANY_REQUESTS, CHAT_START_LIMIT_REACHED, CONVERSATION_EXISTS (try again). Not built: a per-row action in the application lists.

**Review fixes (2026-12-11):** a filter that hides everything shows only "Filtreye uyan başvuru yok." (no extra text, no "Tümünü göster" button). The Tarih column is left aligned. The sort select reads "Başvuran: A–Z / Z–A" (names since 2026-12-27).

## 6. Owner review (2026-12-24)

- **Not opened yet:** a row nobody in the kurum has opened has a small dot before the name and no tint, so only the header is coloured (owner 2026-12-27); screen readers hear "Görülmedi" before the name. The separate "Yeni" chip in Durum is gone, so the status word stands alone.
- **Yaş column:** the bare number ("12"), since the column already says Yaş; grades still read "5. sınıf".
- **Filters:** no visible "Durum" and "Sırala" labels, as on Öğrenciler (the labels stay for screen readers). The status select's first option reads "Tüm durumlar", next to "Tüm kurslar".

## Excel (2026-12-26)

"Excel’e aktar" (green) on the title row, and above the filters in the course tab, opens the shared export form without dates (`ApplicationsExport.vue`, `ExportForm.vue`). One file is every application of one course (`GET /providers/{id}/courses/{id}/exports/applicants.xlsx`, API doc 24), so the page asks for the course first; it starts with the course the list is filtered by, and drafts are not offered. The KVKK tick is required.

**Owner 2026-12-27:** Tarih says the day ("24 Aralık 2026"), not "3 gün önce". Filters at the left, Sırala at the right.

**Owner 2026-12-27 (one layout for every table):** Durum and Kurs at the left, Sırala at the right, **Filtreleri temizle** on its own line, then a search by the applicant's name over the full width (`?q=`, API doc 19).
