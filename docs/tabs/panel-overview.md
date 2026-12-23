# Tab: Genel bakış (panel overview)

**Used by:** [provider side](../sides/provider.md) only (first panel item; phone tab "Özet"). Route `/panel`. Design rules: [DESIGN.md](../../DESIGN.md).

## 1. What it is

The reception desk: **what is waiting for an answer**, in words, each line a link. Numbers and charts are in [panel-stats.md](panel-stats.md), not here.

```
Genel bakış
Demo · Kadıköy Voleybol Kulübü

Bekleyenler
5 yeni başvuru                                   Başvurulara git
2 seçme bu hafta: Salı 17:00 (3 kişi), Perşembe 17:00 (1 kişi)
3 okunmamış mesaj                                Mesajlara git

Kurslar
1 taslak kurs: Yetişkin Yüzme Kursu              Tamamla
Kız Voleybol Okulu başvuru almıyor               Aç

Kurum
Moda havuzu için tam adres yok, haritada görünmüyor   Düzelt
Üyelik: Ücretsiz dönem, 31 Ocak'ta bitiyor             Üyeliğe git
```

- Three groups, each shown only when it has a line. When nothing waits: "Bekleyen bir şey yok." and a line saying what would show here (new application, unread message, draft course, location without a pin, ending membership).
- Each line: the fact in words on the left, one link on the right. No big numbers, no cards, no charts.
- "5 yeni başvuru" = applications **no one in the kurum has opened yet**; "3 okunmamış mesaj" = threads with unread messages. Opening one clears it for the whole kurum (provider.md section 2).
- The link to the kurum's public page is not here; it is on the title row of Kurum bilgileri.

## 2. Sources (API) and what is built

Built in UI step 10 (`src/views/panel/OverviewView.vue`, lines in `src/panel/overview.ts`). Each source loads on its own; a group shows grey rows while one of its sources loads, and a short "Bu bölüm yüklenemedi." when one fails (the others stay).

- **Yeni başvuru:** `GET /providers/{id}/applications?unseen=true&size=1`, the `totalElements` (the same number as the menu badge). Link: `/panel/applications`.
- **Seçme sonucu bekleyen:** `...?status=TRYOUT_PENDING&size=1`, the count only. The list rows carry no tryout date, so the line cannot name the day ("Salı 17:00"); it says "N başvuru seçme sonucunu bekliyor" and links to the list filtered by that status.
- **Okunmamış mesaj:** `GET /providers/{id}/conversations?size=100`; the threads with `unreadCount > 0` are counted in that first page. When the kurum has more threads than the page held, the count reads "N+" (an unread thread further back cannot be seen). Line: "N yazışmada okunmamış mesaj var".
- **Kurslar:** `GET /providers/{id}/courses?size=100`. Drafts, then published courses with `acceptingApplications=false`. Up to three of each get a line with the course name (links to the course); more are counted in one line linking to Kurslar. Archived courses are left out.
- **Konumlar:** `GET /providers/{id}/locations`, those with `hasCoordinates=false` ("haritada görünmüyor, konum işaretlenmemiş"), same three-line rule, link to Konumlar.
- **Üyelik:** `GET /providers/{id}/membership` (doc 27). **Nothing is said while `enforce` is false.** When it is true: a free month (`freeTrial`) that ends within 30 days, a plan without auto-renew that ends within 30 days, a grace period, or no membership.
- The kurum's name is the line under the title.

Empty: "Bekleyen bir şey yok." (all sources answered, no line, no failure).

**Possible later:** one call `GET /providers/{id}/overview` that returns these counts, so the page makes one request instead of six.
