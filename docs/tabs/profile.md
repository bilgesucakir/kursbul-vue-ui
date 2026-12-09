# Tab: Profilim (my account)

**Used by both sides:** [user side](../sides/user.md) (Hesap menu, phone tab "Profilim") and [provider side](../sides/provider.md) (Hesap menu in the shared header). It is the **person's own account**, never the kurum's (the kurum's things are under Kurum paneli › Kurum). **Built in UI 2** (2026-12-06).

Route `/account` with sub-pages. API: doc 17 (accounts), doc 13 (auth).

| Sub-page | Route | What |
|---|---|---|
| Profil | `/account` | name, phone, birth date, home place |
| İlgi alanları | `/account/interests` | **USER accounts only** (the tab is not shown to a provider manager; opening the address gives a calm note and no API call). Branches the person follows, for "a new course opened" notices later. See below |
| Güvenlik | `/account/security` | change password, change email (code to the new address), sessions, log out everywhere |
| Giriş yöntemleri | `/account/logins` | linked Google / Apple, link and unlink (`ConfirmDialog undoable`) |
| Verilerim | `/account/data` | download my data (JSON), delete my account (code by email) |

**İlgi alanları** (UI step 5, API doc 17 "Branch interests"): a short intro in plain words (Kursbul will use the choice to tell the person when a new course opens in these branches; **nothing is sent yet**, the page says so: "nothing reads them yet" in the API), then every branch as a checkbox, in one group per course type (Spor, Sanat, Müzik, El işi ve hobi, Eğitim, each a `fieldset` with a legend; 44px rows; the name in the active language). Sub-branches are not selectable. A search box narrows the list (Turkish-aware lower-casing). The count reads "3 / 20 seçildi"; ticking a 21st is blocked in the browser with a message. One **Kaydet** sends the whole set (`PUT`, an empty set clears it); it stays off until the choice differs from what is saved, so an unchanged set never calls the API. Success: "İlgi alanlarınız kaydedildi." at the top. Loading shows skeleton rows; a load error shows Tekrar dene. Error codes: `UNKNOWN_BRANCH` (nothing changed), `INTERESTS_FOR_USERS_ONLY`, `VALIDATION_FAILED`, all with our own words in both languages. Code: `AccountInterestsView.vue`, helpers in `src/account/interests.ts`.

**"Adına işlem yaptığım kişiler" is not built.** The API decided there are **no saved applicant profiles** (API doc 03, decided 2026-11-28): the application form is filled in fresh each time, and the guardian fields are pre-filled from the account. So there is no such list on Profilim. A provider manager who owns a kurum can't delete their account until the kurum is deleted or handed over (the API refuses).

## Engellenen kurumlar (UI 9)
`/account/blocked` (route `accountBlocked`, tab shown for USER accounts only): the kurums this account blocked in chat (`GET /accounts/{id}/blocks`), each with its name, the date and **Engeli kaldır** (`POST /accounts/{id}/conversations/{conversationId}/unblock`; no confirmation, the row leaves the list and a message at the top says so). Empty: "Engellediğiniz bir kurum yok." A kurum account has no such tab.
