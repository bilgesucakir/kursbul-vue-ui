# Tab: Profilim (my account)

**Used by both sides:** [user side](../sides/user.md) (Hesap menu, phone tab "Profilim") and [provider side](../sides/provider.md) (Hesap menu in the shared header). It is the **person's own account**, never the kurum's (the kurum's things are under Kurum paneli › Kurum). **Built in UI 2** (2026-12-06).

Route `/account` with sub-pages. API: doc 17 (accounts), doc 13 (auth).

| Sub-page | Route | What |
|---|---|---|
| Profil | `/account` | name, phone, birth date, home place |
| Güvenlik | `/account/security` | change password, change email (code to the new address), sessions, log out everywhere |
| Giriş yöntemleri | `/account/logins` | linked Google / Apple, link and unlink (`ConfirmDialog undoable`) |
| Verilerim | `/account/data` | download my data (JSON), delete my account (code by email) |

Users later get **"Adına işlem yaptığım kişiler"** (children and others they apply for) and **branch interests** here (UI step 5). A provider manager who owns a kurum can't delete their account until the kurum is deleted or handed over (the API refuses).
