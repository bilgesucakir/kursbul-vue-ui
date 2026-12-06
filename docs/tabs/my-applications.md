# Tab: Başvurularım (my applications)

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
