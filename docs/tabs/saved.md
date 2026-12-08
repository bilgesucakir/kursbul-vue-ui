# Tab: Kaydettiklerim (saved courses)

**Used by:** [user side](../sides/user.md) only (Hesap menu; inside Profilim on the phone). **UI step 6, built and browser-checked 2026-12-08** (with the heart on search rows and course pages).

Route `/saved`. API: doc 17 (`GET /accounts/{accountId}/saved-courses?page=`, `PUT` / `DELETE .../saved-courses/{courseId}`, and `.../saved-courses/ids` so search rows can show filled hearts), doc 03 (rules).

Rows like search results (see [course-search.md](course-search.md) section 1), newest saved first. The heart removes the course from the list, with "Geri al" in the page message. A course that is no longer published is simply not in the list: the API leaves it out, so "Artık yayında değil" cannot occur and was not built. "Geri al" stays in the page message until the next action (no timer, no toast).

Empty: "Beğendiğiniz kursları kalp ile kaydedin; burada toplanır." with "Kurs ara".
