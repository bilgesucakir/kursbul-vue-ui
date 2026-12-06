# Tab: İstatistikler (panel statistics)

**Used by:** [provider side](../sides/provider.md) only (panel menu; on the phone inside the Kurum tab). **UI step 10.**

Route `/panel/stats`. API: doc 22 (`GET /providers/{id}/stats/{overview|funnel|applications|who-applies|demand}`), doc 10 (what and why, privacy).

## 1. Layout

```
İstatistikler                              Dönem: [Son 30 gün v]  Kurs: [Tümü v]

Görünürlük
  Aramada görüldü 1.240   Sayfası açıldı 310   Başvuruya başladı 42   Başvurdu 28
  ──────────────── a simple horizontal funnel bar per step, with the % between

Başvurular
  a line chart by week, Kabul / Ret / Bekleyen; under it the same numbers as a table

Kimler başvuruyor
  age groups and districts as bars, only when there are enough people (doc 10: aggregate only)

Talep
  what people searched for near you that you don't offer (doc 10 "demand insights")
```

- One period selector and one course filter for the whole page, both in the address.
- **Every chart has its numbers next to it or in a table below**, so it reads without colour and with a screen reader.
- Charts: thin lines and bars in `--primary` and two greys, no gradients, no 3D, axis labels in `--fs-small`. Library: none new if a small SVG part can do it; otherwise ask the owner first (CLAUDE.md dependency rule).
- Small groups are hidden ("Yeterli veri yok") rather than shown, as doc 10 requires.
- "Dışa aktar" (export) comes with doc 24 later.

## 2. States

New kurum: "İlk başvurular geldikçe istatistikler burada görünecek."
