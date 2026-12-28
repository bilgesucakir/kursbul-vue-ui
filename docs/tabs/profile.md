# Tab: Profilim (my account)

**Used by both sides:** [user side](../sides/user.md) (Hesap menu, phone tab "Profilim") and [provider side](../sides/provider.md) (Hesap menu in the shared header). It is the **person's own account**, never the kurum's (the kurum's things are under Kurum paneli › Kurum). **Built in UI 2** (2026-12-06).

Route `/account` with sub-pages. API: doc 17 (accounts), doc 13 (auth).

| Sub-page | Route | What |
|---|---|---|
| Profil | `/account` | name, phone, birth date (read only), **İlgilendiğiniz konum** (city, district, neighbourhood; users only; city and district go together), **E-posta dili** |
| İlgi alanları | `/account/interests` | **USER accounts only** (the tab is not shown to a provider manager; opening the address gives a calm note and no API call). Branches the person follows, for "a new course opened" notices later. See below |
| Bildirimler | `/account/notifications` | the email switches that work today and the weekly phone notice (see [notifications.md](notifications.md) section 3) |
| Engellenen kurumlar | `/account/blocked` | **USER accounts only.** The kurums blocked in chat, with **Engeli kaldır** (section below) |
| Güvenlik | `/account/security` | change password (hint only "Şifre değişince tüm cihazlardaki oturumlar kapanır."), change email, sessions, log out everywhere. **E-posta:** the page shows only an empty "Yeni e-posta adresi" (never prefilled, `autocomplete="off"`, own field name) and "Kod gönder"; pressing it opens a dialog (`ReauthDialog`) asking the current password (accounts without one: a code is mailed to the current address first, and the dialog asks for it); then the code to the new address is asked on the page |
| Giriş yöntemleri | `/account/logins` | linked Google / Apple, link and unlink (`ConfirmDialog undoable`); a narrow section (`--w-auth`) so the Google and Apple buttons fit, "E-posta ve şifre" in normal text |
| Verilerim | `/account/data` | download my data (JSON); **Hesabı sil**: no field on the page, the button opens `ReauthDialog` asking the password (no password: the code mailed when the button is pressed), then deletes. The sole-owner note ("Bir kurumun tek sahibiyseniz…") shows for kurum accounts only. Legal texts show their version as "(1 Aralık 2026)" when it is a date |

**İlgi alanları** (UI step 5, API doc 17 "Branch interests"): no intro line (owner review 2026-12-10; the choice is for "a new course opened" notices later, nothing reads it yet in the API), just every branch as a checkbox, in one group per course type (Spor, Sanat, Müzik, El işi ve hobi, Eğitim, each a `fieldset` with a legend; 44px rows; the name in the active language). Sub-branches are not selectable. A search box narrows the list (Turkish-aware lower-casing). The count reads "3 / 20 seçildi"; ticking a 21st is blocked in the browser with a message. One **Kaydet** sends the whole set (`PUT`, an empty set clears it); it stays off until the choice differs from what is saved, so an unchanged set never calls the API. Success: "İlgi alanlarınız kaydedildi." at the top. Loading shows skeleton rows; a load error shows Tekrar dene. Error codes: `UNKNOWN_BRANCH` (nothing changed), `INTERESTS_FOR_USERS_ONLY`, `VALIDATION_FAILED`, all with our own words in both languages. Code: `AccountInterestsView.vue`, helpers in `src/account/interests.ts`.

**"Adına işlem yaptığım kişiler" is not built.** The API decided there are **no saved applicant profiles** (API doc 03, decided 2026-11-28): the application form is filled in fresh each time, and the guardian fields are pre-filled from the account. So there is no such list on Profilim. A provider manager who owns a kurum can't delete their account until the kurum is deleted or handed over (the API refuses).

## Engellenen kurumlar (UI 9)
`/account/blocked` (route `accountBlocked`, tab shown for USER accounts only): the kurums this account blocked in chat (`GET /accounts/{id}/blocks`), each with its name, the date and **Engeli kaldır** (`POST /accounts/{id}/conversations/{conversationId}/unblock`; no confirmation, the row leaves the list and a message at the top says so). Empty: "Engellediğiniz bir kurum yok." A kurum account has no such tab.

**İlgi alanları (2026-12-18):** the chosen interests are shown first as one comma separated line (or "Henüz ilgi alanı seçmediniz."), with an "İlgi alanları ekle" button. The picker (search, counter, grouped chips, "+ Daha fazla") opens from that button and "Bitti" closes it again; saving is unchanged (one PUT of the whole set), and the picker closes after a successful save. A change that is not saved yet keeps a Kaydet button under the text. **Verilerim:** "Verilerimi indir" has the download icon before the text.
