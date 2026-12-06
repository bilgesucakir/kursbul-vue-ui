# Tab: Başvurular (panel applications)

**Used by:** [provider side](../sides/provider.md) only (panel menu with the new-application count; phone tab "Başvurular"). The user side has [my-applications.md](my-applications.md) ("Başvurularım"). The same list also appears inside one course (Kurslar › course › Başvurular). **UI step 7.**

Routes: `/panel/applications`, one application `/panel/applications/:id`. API: doc 19 (`GET /providers/{id}/applications?courseId=&status=&page=`, `GET .../applications/{id}`, the action routes), doc 05 (rules).

## 1. List

```
Başvurular
Kurs: [Tüm kurslar v]
Yeni 5 · İnceleniyor 3 · Seçme 4 · Kabul 14 · Ret 2 · Tümü 28
───────────────────────────────────────────────────────────────────────
Başvuran              Kurs                    Durum            Tarih
Elif Kaya             Kız Voleybol Okulu      ■ Yeni           bugün
Deniz Ak              Kız Voleybol Okulu      ■ Seçme 12 Ara   3 gün önce
───────────────────────────────────────────────────────────────────────
```

- **Yeni** = not yet opened by anyone in the kurum. Opening an application marks it seen for everyone; the menu count goes down. Who opened it is not stored. Its status does not change by opening.
- Default filter is **Yeni**, oldest first, so nobody waits longest.
- **Sırala:** en yeni / en eski, ada göre A–Z / Z–A, duruma göre (in the address with the filters; API `sort` needed).

## 2. One application

Left: the applicant (the person applied for, their age or grade, the account holder if different), every answer, the status history. Right column (or below on phones): the actions that fit the status, as in doc 19:

| Status | Actions |
|---|---|
| Yeni (`SUBMITTED`) | İncelemeye al · Seçmeye çağır (tryout courses) · Kabul et (no tryout) · Kabul etme |
| İnceleniyor (`IN_REVIEW`) | Seçmeye çağır · Kabul et · Kabul etme |
| Seçme (`TRYOUT_PENDING`) | Kabul et · Kabul etme (reason "Seçmeye gelmedi" etc.) |
| Kabul edildi (`ACCEPTED`) | Kurstan çıkar |

- **Opening an application marks it seen** but does not change its status; "İncelemeye al" is a choice.
- "Seçmeye çağır" asks date and time (future), place and a note; the person sees them.
- "Kabul etme" and "Kurstan çıkar" ask an optional reason and note, and say clearly that **the person will see them**.
- Every action sends `version`; a colleague's earlier change shows "Bu başvuru başka bir yönetici tarafından güncellendi." and the new state.
- "Mesaj gönder" opens or starts the thread with the applicant ([messages.md](messages.md)).
- **Health answers** (sports only: height, weight, support needs) are shown in their own block marked "Sağlık bilgisi", only while the applicant's consent holds; never exported (doc 24).

## 3. States

Empty: "Henüz başvuru yok. Yayında olan ve başvuru alan kurslarınıza gelen başvurular burada görünür."
