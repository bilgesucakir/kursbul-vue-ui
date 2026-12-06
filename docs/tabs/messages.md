# Tab: Mesajlar (messages)

**Used by both sides, with differences:** [user side](../sides/user.md) (header, `/messages`) and [provider side](../sides/provider.md) (panel menu, `/panel/messages`). The admin reads threads from a course or a provider page ([../admin-panel.md](../admin-panel.md), A5). **UI step 9.**

API: doc 21 (conversations, messages, read marks, block, report), doc 06 (rules). A thread is always between one user and one kurum, and starts from an application.

## 1. Layout (both sides)

At 900px and wider, two panes; on phones, the list and the thread are separate screens.

```
Mesajlar
┌────────────────────────┬─────────────────────────────────────────┐
│ Demo · Kadıköy Voleybol│ Demo · Kadıköy Voleybol Kulübü          │
│ Kız Voleybol Okulu   2 │ Kız Voleybol Okulu · Elif için          │
│ Salı antrenmanı ...    │─────────────────────────────────────────│
│────────────────────────│        Merhaba, Salı günü forma ...     │
│ ...                    │  Evet, ilk derste verilecek.            │
│                        │                                         │
│                        │ [ Mesajınızı yazın                ] [Gönder] │
└────────────────────────┴─────────────────────────────────────────┘
```

- List rows: the other side's name, the course, the last line, and the unread count as a plain number. Newest first.
- Thread: oldest first, loads older messages on scroll up (`before=` cursor). Own messages on the right in `--primary-soft`, the other side's on the left on `--surface`. Times in small `--muted` text; days separated by a date line.
- Text only in v1 (doc 06). No v-html: messages are shown as text.
- Thread menu: **Engelle** (block) / **Şikayet et** (report a message), each with `ConfirmDialog`.

## 2. User side

- The other side is shown as the **kurum's name**, never a manager's name (doc 21).
- A thread starts from an application ("Mesaj gönder" on the application or the course space).

## 3. Provider side

- The other side is the user's name and the course. A filter by course sits above the list ("Tüm kurslar v").
- **One read mark for the whole kurum** (owner, 2026-12-06): when any manager opens a thread, it is read for everyone. Who read it is not shown. (API change needed: today doc 21 keeps one mark per manager.)
- **Sırala:** en yeni / en eski.
- A thread can be started from an application in Başvurular (`POST /providers/{id}/applications/{applicationId}/conversation`).

## 4. States

Empty: user side "Henüz mesajınız yok. Başvurduğunuz kurumlara başvuru sayfasından yazabilirsiniz."; provider side "Henüz mesaj yok. Başvuranlara Başvurular sayfasından yazabilirsiniz."
