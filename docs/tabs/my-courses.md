# Tab: Kurslarım (my courses)

**Used by:** [user side](../sides/user.md) only (header; phone tab "Kurslarım"). A provider manager is sent to the panel. **UI step 8**, built (user side).

Routes: `/my-courses`, `/my-courses/join` (join with a code), one course's space `/my-courses/:courseId`. API: doc 19 (`GET /accounts/{accountId}/courses`), doc 20 (course space, notifications), doc 31 section 1 "User side" (join codes).

## 1. Kurslarım (built)

- The list (web round 2; again since 2026-12-27, after a time with two cards side by side): one course per row, each a card with the info at the left (the course name links to the **public course page**, then "Demo · <kurum>", "<kişi> için") and **Kurs alanına git ›** at the right, vertically centred, going to `/my-courses/:courseId`. The header and the content share one width (`--w-panel`); the empty state sits on a `.surface`.
- Top: **Yaklaşan etkinlikler**, the first 5 of the combined upcoming events (course, title, date and time in Istanbul time, place). Hidden when there are none.
- **Davet kodu ile katıl** button (see section 3).
- **Onay bekleyen katılımlar:** the account's PENDING joins (`GET course-joins?status=PENDING`): course, provider, "X için", an "Onay bekleniyor" pill and **Geri çek** (asks first, `POST .../withdraw`). Rejected, withdrawn and expired joins are not listed.
- Above the courses: the same List tools as Başvurularım (type, student, kurum, Sırala, search; 2026-12-28), hidden without any course.
- The courses (`myCourses`, every row read at once, `LIST_SIZE` shown per page with the pager under them): one row per course, the course name (link to its space), provider, and "X için" when the person is not the account's own person. A parent with two children in one course sees two rows.
- Empty (no courses and no pending joins): "Henüz kabul edildiğiniz bir kurs yok." with "Kurs ara".
- The list is the union of accepted applications and open enrolments (students the kurum added or matched, accepted join codes). A row has `source` (`APPLICATION` or `ENROLMENT`); a missing `source` (older API) is an application. Enrolment rows have no `applicationId`.

## 2. A course's space (Kurs alanı, built, read only)

Header row (web round 2, 2026-12-13): the course name is the link to the public course page, the kurum name links to the public kurum page (its id is read once from the public course; plain text if that fails); there is no separate "Kurs sayfası" link. At the right of the same row: **Mesaj gönder** (paper plane first) and **Kurstan ayrıl** (they wrap under the title on a narrow screen). A `.seg` **Duyurular / Etkinlikler** kept in the address (`?view=events`) is the only segmented control; in the events view **Yaklaşan / Geçmiş** (`past=1`) are filter chips (the Başvurularım chip style) on their own row under it.

- Announcements: pinned first (API order), "Sabitlendi" pill, title, body as plain text (line breaks kept, never markup), date.
- Events: title, date and time range (Istanbul time), place, description, link (only http and https, new tab, `rel="noopener noreferrer"`).
- Read marks: lists never mark. After items are shown, each is marked once with `POST .../read` (fire and forget, failures ignored, never twice for the same id in one page view).
- "Daha fazla göster" loads the next page of 20.
- **Kurstan ayrıl** (`ConfirmDialog`, `POST .../applications/{id}/leave`), then back to Kurslarım with a notice. With two children in the course it asks which person leaves. **Enrolment rows cannot be left here** (the API has no endpoint): instead the note "Kurstan ayrılmak için kurumla iletişime geçin."
- Not built: the "Bilgiler" tab. No replies.
- A course that is not among the account's courses shows "Bu kursun alanını göremezsiniz" with a link to Kurslarım (same as the API's 404 `COURSE_NOT_FOUND`).

## 3. Join with a code (built)

`/my-courses/join`.

1. **The code.** Typed text is trimmed, upper-cased and spaces and dashes are removed, as the API does. A string that cannot be a code (not 8 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`) is not sent, because every lookup counts against the rate limit. `POST .../course-joins/lookup {code}` returns the course name, provider and what the form needs. The code is only ever in the request body, never in an address.
2. **The person who joins.** First and last name, birth date (day / month / year selects), **gender only when the lookup says `genderRequired`**, **grade only for Eğitim** (`gradeRequired`, with its range), the guardian block under 18 (prefilled from the account like the application form), the privacy consent and (under 18) the guardian consent, never pre-ticked, each with the current text version. No health data, no notes. `POST .../course-joins` then goes to Kurslarım with "Katılım isteğiniz gönderildi."
3. The kurum accepts or rejects later (panel, Üyeler). Until then there is no access to the course.

Errors are said in words: `JOIN_CODE_NOT_FOUND` is one generic message for every unusable code (and sends the person back to step 1), `DUPLICATE_JOIN`, `ALREADY_ENROLLED`, `ALREADY_APPLIED`, `JOIN_LIMIT_REACHED`, the rate limit, and the form codes at their field. Nothing typed is stored in the browser.

## 4. States

Loading: grey rows. Errors: `ErrorState` with "Tekrar dene".

## 5. Mesaj gönder (UI 9)
In the header of a course's space, under the course line: **Mesaj gönder** opens `/messages/new?providerId=…&courseId=…`. The member rows have no kurum id, so `MessageEntry` reads it from the public course page; if that fails the button is left out.
