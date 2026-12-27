# Tab: Mesajlar (messages)

**Used by both sides, with differences:** [user side](../sides/user.md) (header, `/messages`) and [provider side](../sides/provider.md) (panel menu, `/panel/messages`). The admin reads threads from a course or a provider page ([../admin-panel.md](../admin-panel.md), A5). **UI step 9 (built).**

API: doc 21 (conversations, messages, read marks, block, report), doc 06 (rules). A thread is always between one user and one kurum. A user can start one with any public kurum (from the kurum or course page, `/messages/new`); a kurum starts one only from an application.

## 1. Layout (both sides)

At 900px and wider, two panes (the list `--w-filters` wide on the left, the thread on the right). Below that, the list (`/messages`) and the thread (`/messages/:id`) are separate screens; the thread has a back link (`BackLink`) to the list.

```
Mesajlar
┌────────────────────────┬─────────────────────────────────────────┐
│ Demo · Kadıköy Voleybol│ Demo · Kadıköy Voleybol Kulübü          │
│ Kız Voleybol Okulu   2 │ Kız Voleybol Okulu            [Engelle] │
│ Siz: Salı antrenmanı ..│        Merhaba, Salı günü forma ...     │
│ ...                    │  Evet, ilk derste verilecek.            │
│                        │ [ Mesajınızı yazın             ➤ ]  │
└────────────────────────┴─────────────────────────────────────────┘
```

- **List rows** (`ConversationList`): the other side's name, the course (a small pill, `--fs-tag`, smaller than the last line; owner 2026-12-23), the last line ("Siz: " in front when our side wrote it), a short time (clock today, "Dün", then "9 Ara") and the unread count as a small number badge. Newest first; "Daha fazla göster" loads the next page. Refreshed every 30 s while the tab is visible.
- **Thread** (`MessageThread`): header with the name and the course; messages oldest first, own on the right on `--primary-soft`, the other side's on the left on `--surface`; small muted times; a date line between days ("Bugün", "Dün", "9 Aralık 2026", Istanbul days). "Daha eski mesajlar" at the top loads `before=<first id>` and keeps the scroll position. On open the newest 30 are loaded, the pane scrolls to the bottom and the thread is marked read (the list row goes to 0 and the header bell is counted again).
- **Polling:** `after=<last id>` every 10 s while the thread is open and the tab is visible (nothing while hidden; one run when it comes back). A new message from the other side marks the thread read again. No websockets (API doc 21).
- **Composer** (`MessageComposer`): Enter sends, Shift+Enter is a new line; the send button is a **paper-plane icon button inside the text box, bottom right** (user: a green circle; kurum: a bare blue icon, no box, owner 2026-12-26); the box shows a scrollbar only when the message is longer than its max height (`aria-label` "Gönder", "Gönderiliyor…" while sending). Trimmed, 1 to 2000 characters; the characters left show in the last 200. Off while sending; the text stays if the send fails.
- Text only in v1 (doc 06). No v-html: bodies are shown as text with `white-space: pre-wrap`. A message body never goes into an address, a log or storage; the pure helpers are in `src/chat/`.
- **Thread actions:** "Engelle" (soft red `.btn.danger.small`) in the header (`ConfirmDialog`, undoable: the other side cannot write to you, you can unblock later). When we blocked, the composer is replaced by "Bu konuşmayı engellediniz." with "Engeli kaldır". When the other side blocked (or the kurum is switched off) a calm note "Bu konuşmada şu an mesaj gönderilemiyor." replaces the composer; who blocked is never said (the API only gives `blockedByMe` and `canSend`). A refused send (409 `CONVERSATION_BLOCKED` / `CONVERSATION_UNAVAILABLE`, 429) is said in words and the conversation is read again.
- **Back link and header links** (owner review 2026-12-10): above the thread a back link on every width, to "Mesajlar" or, when the person came from another page of ours (e.g. the application that said "Konuşmayı aç"), "Geri dön" to it (the router's history `back`). A user's header names the kurum and the course as links to their public pages. The list pane and the thread pane are the same height from 900px.
- **Şikayet et:** a **red flag icon button** (`title` and `aria-label` "Şikayet et") under each message of the **other** side (on hover or focus on a pointer device, always on touch) opens `ReportDialog` with `MESSAGE`; on success "Şikayetiniz alındı." Reading and reporting stay possible while blocked.
- **Notifications:** a `NEW_MESSAGE` notice opens `/messages/:conversationId` (user) or `/panel/messages/:conversationId` (kurum), the list when the id is missing.

## 2. User side

- The other side is shown as the **kurum's name**, never a manager's name (doc 21).
- **Yeni mesaj** (`/messages/new?providerId=&courseId=`, users only): "Kime: <kurum>" (and the course), a text box and "Gönder". The names come from the public kurum and course pages. `start` opens the thread, or reuses the existing one (said nothing), and goes to `/messages/:id`. Errors in words: `PROVIDER_NOT_FOUND` / `COURSE_NOT_FOUND`, `OWN_PROVIDER`, `CONVERSATION_BLOCKED`, `CHAT_START_LIMIT_REACHED`, `TOO_MANY_REQUESTS`, `CONVERSATION_EXISTS`. Without `providerId`: a short note and a link to Kurs ara. The entry buttons ("Mesaj gönder" on the kurum and course pages) are separate.

## 3. Provider side

- **Header shade (owner 2026-12-23):** the thread header (name, course, Engelle) is a shade lighter than the message space (`--d3-field` mixed into `--surface`), so the two read apart.
- The other side is the user's first and last name and the course.
- **One read mark for the whole kurum** (owner, 2026-12-06, built in the API, V26): when any manager opens a thread it is read for everyone. Who read it is not shown.
- **Sırala:** En yeni / En eski / İsme göre (A–Z) / İsme göre (Z–A) (`NEWEST`, `OLDEST`, `NAME_ASC`, `NAME_DESC`), kept in the address (`?sort=`, left out when NEWEST) and kept while moving between threads.
- **No filter by course:** the API has no course filter on the conversation list (doc 21), so the screen has none; the course is shown on every row.
- A thread can be started from an application in Başvurular ("Mesaj gönder", `POST /providers/{id}/applications/{applicationId}/conversation`).

## 4. States

Empty list: user side "Henüz mesajınız yok. Bir kursun ya da kurumun sayfasından yazabilirsiniz." with "Kurs ara"; kurum side only the plain line "Henüz mesaj yok." (no card, no button; owner 2026-12-23). Loading: grey rows; a failed load: "Tekrar dene". A conversation that is not the caller's or does not exist: "Bu konuşma bulunamadı." (the API answers 404 for both).

## 5. Code

`src/views/messages/MessagesView.vue` (both sides, chosen by the route name `panel…`), `NewMessageView.vue`; `src/components/chat/` (`ConversationList`, `MessageThread`, `MessageComposer`, `ReportDialog`); `src/chat/` (`helpers` merging, day lines, times, body checks; `errors`; `backend` one face for both sides; `useThread`, `useConversationList`, `usePolling`). Strings under `chat` in `src/i18n`. Tests: `src/chat/helpers.test.ts`, `src/views/messages/messages.test.ts`.

## 6. The list follows a sent message (2026-12-10)

When our own message is sent, the list row is updated (last line, time, unread 0) and, with the **NEWEST** sort, moved to the top (`ThreadHooks.onSent` in `useThread`, `patch(id, changes, moveToTop)` in `useConversationList`). With any other sort the row is only updated in place. Blocking and re-reading a thread never move a row. Tests: `messages.test.ts` ("moves the row to the top…", "keeps the row where it is…").

## 7. Application steps in the thread (2026-12-10)

Steps of an application (sent, in review, tryout, accepted, rejected, withdrawn, left, removed, course deleted) come from the API as messages with `kind: 'APPLICATION_EVENT'` and an `event` (`body` and `senderName` are null; a missing `kind` is TEXT). In the thread they are a **quiet centred line** (small, muted, no bubble) with the clock time, worded per side ("Başvurunuz kabul edildi" for the user, "Kabul edildi" for the kurum), with the tryout time and place and the course name after " · ". The line links to `/applications/:id` (user) or `/panel/applications/:id` (kurum). A step line has **no "Şikayet et"**, no own-message styling, no read mark; polling a new step line does not mark the thread read. Conversation rows carry `lastEvent` when the newest item is a step: the preview then shows the short wording ("Seçmeye çağrıldınız · Kurs"), the unread badge is unchanged, and sending a text clears it. Helpers: `isStepLine`, `stepText`, `stepLink`, `previewLine` in `src/chat/helpers.ts`; strings `chat.step`. Tests: `src/chat/steps.test.ts`.

Built: "Konuşmayı aç" on both application pages.

**Review fixes (2026-12-12):** the kurum's Mesajlar list has no visible "Sırala" word, only the select (its name stays for screen readers). The send icon has no border and no background and is centred in the box (the keyboard focus ring stays); the box is one growing row, so the placeholder and the text are centred top to bottom.

**Kurum logo (2026-12-18):** on the user side the conversation list shows the kurum's logo as a small rounded square before the kurum name, and the thread header shows it before the name (API: `providerLogo`, an image object or null; the logos of a page are read in one query). Without a logo the initials of the kurum's name sit in a tinted square (`ProviderLogo.vue`). The kurum side lists people and is unchanged.

**Owner 2026-12-27:** Sırala of the conversation list sits at the left with its icon, because nothing else is in its row.
