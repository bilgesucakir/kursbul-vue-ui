# Tab: Kurslarım (my courses)

**Used by:** [user side](../sides/user.md) only (header; phone tab "Kurslarım"). A provider manager is sent to the panel. **UI step 8** (with the course space).

Route `/my-courses`, one course's space `/my-courses/:courseId`. API: doc 19 (`GET /accounts/{accountId}/courses`), doc 20 (course space: announcements, events, notifications).

## 1. What it is

The courses the person, or a person they act for (a child), is **accepted** to. Saved courses are not here (they are in [saved.md](saved.md)); applications still waiting are in [my-applications.md](my-applications.md).

```
Kurslarım
─────────────────────────────────────────────────────────────
Kız Voleybol Okulu                          Elif için
Demo · Kadıköy Voleybol Kulübü · Salı, Perşembe 17:00
2 yeni duyuru · Sonraki etkinlik: Cumartesi maç, 14:00
─────────────────────────────────────────────────────────────
```

Each row: course name (link to its space), for whom, provider, schedule, and what is new.

## 2. A course's space (Kurs alanı)

Tabs across the top: **Duyurular** (announcements, newest first, pinned ones on top, read only in v1), **Etkinlikler** (upcoming events; past ones behind "Geçmiş"), **Bilgiler** (the course page's facts). Actions: "Mesaj gönder" (opens the thread with the kurum) and "Kurstan ayrıl" (`POST .../applications/{id}/leave`, `ConfirmDialog`).

## 3. States

Empty: "Henüz kabul edildiğiniz bir kurs yok." with "Kurs ara". Errors: `ErrorState`.
