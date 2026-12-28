# Tab: Başvurularım (my applications)

**Built and browser-checked 2026-12-08.** Code: `src/views/applications/` (ApplyView, MyApplicationsView, MyApplicationView), `src/applications/`, `src/components/applications/`.

**Used by:** [user side](../sides/user.md) only (header; phone tab "Başvurularım"). The provider side has its own, different page: [panel-applications.md](panel-applications.md) ("Başvurular": the provider *receives*). **UI step 7.**

Route `/applications`, one application `/applications/:id`. API: doc 19 (`GET /accounts/{accountId}/applications?status=`, `GET .../applications/{id}`, `POST .../applications` to apply), doc 05 (rules).

## 1. List

```
Başvurularım
Tümü 4 · Bekleyen 2 · Kabul 1 · Bitti 1

Kız Voleybol Okulu · Elif için        (● Seçme bekleniyor)
Demo · Kadıköy Voleybol Kulübü        Seçme: 12 Aralık 17:00, Spor salonu

Piyano (birebir)                      (● İnceleniyor)
Demo · Çankaya Sanat ve Müzik Atölyesi  5 Aralık'ta gönderildi
```

Each status is a tinted pill with a word (no dot) (doc 19 status machine): Gönderildi (`SUBMITTED`), İnceleniyor (`IN_REVIEW`), Seçme bekleniyor (`TRYOUT_PENDING`, with date and place), Kabul edildi (`ACCEPTED`), Kabul edilmedi (`REJECTED`), Geri çekildi (`WITHDRAWN`), Ayrıldı (`LEFT`), Kurstan çıkarıldı (`REMOVED`).

## 2. One application

The course name and the kurum name are links (the kurum page needs `providerId`, which the API sends; null when the course is gone). Applicant box "Başvuru detayları": every filled field in one list (name, birth date with the age, gender, phone, grade, who applied, the guardian's name, phone and relationship, the note); empty ones are not shown. Every answer as sent, the status history with dates, and actions that fit the status: "Başvuruyu geri çek" (with `ConfirmDialog`), "Mesaj gönder". Health answers (sports only) can have their consent withdrawn (`DELETE .../health-consent`), which removes them.

## 3. States

Empty: "Henüz başvurunuz yok." with "Kurs ara".

## 4. As built (UI 7, 2026-12-08, browser-checked)

- **List** `/applications?status=&page=`: newest first; the status tabs (Tümü and the 8 statuses) are links, so the filter is in the address; paging. Above the rows are the List tools (2026-12-28, as in the apps): course type, student and kurum (each only when there are two or more to choose from), Sırala (En yeni, En eski, Kurs: A–Z, Z–A) and the search. The page reads every row (100 at a time, `api/allRows.ts`) and does this itself (`search/ownLists.ts`); names never go into the address. On phones the status is a select with these filters instead of the pills. No tools and no pills without any application. A row shows the course, for whom ("Kendim" or the applicant's name), the provider, the status word and "N Aralık'ta gönderildi". The list API has no tryout fields, so a row in `TRYOUT_PENDING` reads its own application once to show date (Turkish clock) and place. Empty: "Henüz başvurunuz yok." with "Kurs ara".
- **One application** `/applications/:id`: every answer, the health answers in their own block (only while they exist), guardian, notes, the tryout while it waits, the reason and note when the kurum said no, and the dates as a short timeline (built from the dates the API returns; there is no history endpoint). Actions with a `ConfirmDialog` each: "Başvuruyu geri çek" (open statuses), "Kurstan ayrıl" (`ACCEPTED`), "Sağlık bilgisi onayını geri çek" (health block present; the application is read again so the block is gone).
- **Applying** `/courses/:id/apply` (route meta `signedIn`: signed-out people go to sign-in and come back; a kurum manager sees a calm note and no form; a course that takes no applications shows a calm message with a link back):
  - Who: Kendim (names and birth date filled from the account and locked) / Çocuğum / Başka biri. Gender is asked for every course type (the API requires it); grade only for Eğitim (required there); the guardian block only under 18 on the Turkish day, pre-filled from the account; notes 2000.
  - Health (optional): height and weight only for Sporlar, both or neither; support needs with an optional text. Any health answer opens its own, unticked consent box; without health answers there is no consent. Removing the answers unticks and hides the consent.
  - The course's health warnings need a tick; with `healthReportRequired` the page says Kursbul never asks for or stores the report.
  - Consents: the name of the legal text inside the sentence is the link (new tab: "Aydınlatma Metni’ni okudum."); **no version is shown on the form** (the current version from `/api/v1/legal/versions` is still sent); none is pre-ticked. `LEGAL_VERSION_OUTDATED` reloads the versions, unticks and asks again.
  - Layout (owner review 2026-12-10): the form column is centred (`--w-apply`), text left-aligned; "Kim için başvuruyorsunuz?" and every section title sit above their box; "Kursiyer bilgileri" is the applicant box; more air between rows. **On send every wrong or empty required field shows its red message, there is no banner at the top, and the focus goes to the first wrong field.** An age outside the course range is "Girilen yaş bu kursa uygun değil." at the birth date (the range stays as the hint).
  - The age, grade and gender rules of the course are said at the field before sending; every API error code is said at its field (`src/applications/applyForm.ts`). `DUPLICATE_APPLICATION` links to Başvurularım; `APPLICATION_LIMIT_REACHED` (429) says the wait in words from `Retry-After`; `COURSE_NOT_ACCEPTING_APPLICATIONS` turns the form into the calm message.
  - Nothing typed is stored (no draft), logged or put in the address. On success the new application page opens with "Başvurunuz gönderildi." (kept in memory for one page change).

## 5. Mesaj gönder (UI 9)
On one application page, under the course line: **Mesaj gönder** opens `/messages/new?providerId=…&courseId=…`. The application has no kurum id, so `MessageEntry` reads it once from the public course page (`GET /courses/{id}/public`); if the course is gone or not public the button is left out.
