# Tab: Başvurularım (my applications)

**Built and browser-checked 2026-12-08.** Code: `src/views/applications/` (ApplyView, MyApplicationsView, MyApplicationView), `src/applications/`, `src/components/applications/`.

**Used by:** [user side](../sides/user.md) only (header; phone tab "Başvurularım"). The provider side has its own, different page: [panel-applications.md](panel-applications.md) ("Başvurular": the provider *receives*). **UI step 7.**

Route `/applications`, one application `/applications/:id`. API: doc 19 (`GET /accounts/{accountId}/applications?status=`, `GET .../applications/{id}`, `POST .../applications` to apply), doc 05 (rules).

## 1. List

```
Başvurularım
Tümü 4 · Bekleyen 2 · Kabul 1 · Bitti 1
──────────────────────────────────────────────────────────────
Kız Voleybol Okulu · Elif için        ■ Seçme bekleniyor
Demo · Kadıköy Voleybol Kulübü        Seçme: 12 Aralık 17:00, Spor salonu
──────────────────────────────────────────────────────────────
Piyano (birebir)                      ■ İnceleniyor
Demo · Çankaya Sanat ve Müzik Atölyesi  5 Aralık'ta gönderildi
```

Statuses as words with `StatusText` (doc 19 status machine): Gönderildi (`SUBMITTED`), İnceleniyor (`IN_REVIEW`), Seçme bekleniyor (`TRYOUT_PENDING`, with date and place), Kabul edildi (`ACCEPTED`), Kabul edilmedi (`REJECTED`), Geri çekildi (`WITHDRAWN`), Ayrıldı (`LEFT`), Kurstan çıkarıldı (`REMOVED`).

## 2. One application

Every answer as sent, the status history with dates, and actions that fit the status: "Başvuruyu geri çek" (with `ConfirmDialog`), "Mesaj gönder". Health answers (sports only) can have their consent withdrawn (`DELETE .../health-consent`), which removes them.

## 3. Applying (from the course page)

A one-column form (560px): for whom (me / a person I act for), the answers the course asks, health answers only for sports courses (height and weight optional, doc 05), consent for health data with its own box. Then "Başvuruyu gönder". After sending: the page for the new application with "Başvurunuz gönderildi."

## 4. States

Empty: "Henüz başvurunuz yok." with "Kurs ara".

## 5. As built (UI 7, 2026-12-08, browser-checked)

- **List** `/applications?status=&page=`: newest first; the status tabs (Tümü and the 8 statuses) are links, so the filter is in the address; paging. A row shows the course, for whom ("Kendim" or the applicant's name), the provider, the status word and "N Aralık'ta gönderildi". The list API has no tryout fields, so a row in `TRYOUT_PENDING` reads its own application once to show date (Turkish clock) and place. Empty: "Henüz başvurunuz yok." with "Kurs ara".
- **One application** `/applications/:id`: every answer, the health answers in their own block (only while they exist), guardian, notes, the tryout while it waits, the reason and note when the kurum said no, and the dates as a short timeline (built from the dates the API returns; there is no history endpoint). Actions with a `ConfirmDialog` each: "Başvuruyu geri çek" (open statuses), "Kurstan ayrıl" (`ACCEPTED`), "Sağlık bilgisi onayını geri çek" (health block present; the application is read again so the block is gone). **"Mesaj gönder" is not built** (UI 9).
- **Applying** `/courses/:id/apply` (route meta `signedIn`: signed-out people go to sign-in and come back; a kurum manager sees a calm note and no form; a course that takes no applications shows a calm message with a link back):
  - Who: Kendim (names and birth date filled from the account and locked) / Çocuğum / Başka biri. Gender is asked for every course type (the API requires it); grade only for Eğitim (required there); the guardian block only under 18 on the Turkish day, pre-filled from the account; notes 2000.
  - Health (optional): height and weight only for Sporlar, both or neither; support needs with an optional text. Any health answer opens its own, unticked consent box; without health answers there is no consent. Removing the answers unticks and hides the consent.
  - The course's health warnings need a tick; with `healthReportRequired` the page says Kursbul never asks for or stores the report.
  - Consents show the current version of each text from `/api/v1/legal/versions` with a link to the text; none is pre-ticked. `LEGAL_VERSION_OUTDATED` reloads the versions, unticks and asks again.
  - The age, grade and gender rules of the course are said at the field before sending; every API error code is said at its field (`src/applications/applyForm.ts`). `DUPLICATE_APPLICATION` links to Başvurularım; `APPLICATION_LIMIT_REACHED` (429) says the wait in words from `Retry-After`; `COURSE_NOT_ACCEPTING_APPLICATIONS` turns the form into the calm message.
  - Nothing typed is stored (no draft), logged or put in the address. On success the new application page opens with "Başvurunuz gönderildi." (kept in memory for one page change).

## 6. Mesaj gönder (UI 9)
On one application page, under the course line: **Mesaj gönder** opens `/messages/new?providerId=…&courseId=…`. The application has no kurum id, so `MessageEntry` reads it once from the public course page (`GET /courses/{id}/public`); if the course is gone or not public the button is left out.
