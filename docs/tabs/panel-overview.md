# Tab: Genel bakış (panel overview)

**Used by:** [provider side](../sides/provider.md) only (first panel item; phone tab "Özet"). Route `/panel`. Design rules: [provider.md](../sides/provider.md) section 3.

## 1. What it is

The reception desk: **what is waiting for an answer**, in words, each line a link. Numbers and charts are in [panel-stats.md](panel-stats.md), not here.

```
Genel bakış
Demo · Kadıköy Voleybol Kulübü

Bekleyenler
─────────────────────────────────────────────────────────────
5 yeni başvuru                                   Başvurulara git
2 seçme bu hafta: Salı 17:00 (3 kişi), Perşembe 17:00 (1 kişi)
3 okunmamış mesaj                                Mesajlara git
─────────────────────────────────────────────────────────────

Kurslar
─────────────────────────────────────────────────────────────
1 taslak kurs: Yetişkin Yüzme Kursu              Tamamla
Kız Voleybol Okulu başvuru almıyor               Aç
─────────────────────────────────────────────────────────────

Kurum
─────────────────────────────────────────────────────────────
Moda havuzu için tam adres yok, haritada görünmüyor   Düzelt
Üyelik: Ücretsiz dönem, 31 Ocak'ta bitiyor             Üyeliğe git
─────────────────────────────────────────────────────────────
```

- Three groups, each shown only when it has a line. When nothing waits: "Bekleyen bir şey yok." and the next upcoming event, if any.
- Each line: the fact in words on the left, one link on the right. No big numbers, no cards, no charts.
- "5 yeni başvuru" = applications **no one in the kurum has opened yet**; "3 okunmamış mesaj" = threads with unread messages. Opening one clears it for the whole kurum (provider.md section 2).
- The kurum's own page link sits under the title: "Kurum sayfanızı görün" (the public provider page, new tab).

## 2. Sources (API)

- New applications: not yet seen by the kurum (`provider_seen_at` empty; API change needed, until then `status=SUBMITTED`).
- Tryouts this week: `GET /providers/{id}/applications?status=TRYOUT_PENDING` (date from each).
- Unread messages: `GET /conversations` unread counts (one shared mark per kurum after the API change; today per manager, doc 21).
- Drafts and closed courses: `GET /providers/{id}/courses?status=DRAFT` and `accepting=false` rows.
- Locations without a pin: `GET /providers/{id}/locations` (`hasCoordinates`).
- Membership: `GET /providers/{id}/membership` (doc 27).

**Possible later:** one call `GET /providers/{id}/overview` that returns these counts, so the page makes one request. Until then the page shows each group as its source loads (each with its own `SkeletonRows`).
