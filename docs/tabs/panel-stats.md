# Tab: İstatistikler (panel statistics)

**Used by:** [provider side](../sides/provider.md) only (panel menu; on the phone inside the Kurum tab). **UI step 10.**

Route `/panel/stats`. API: doc 22 (`GET /providers/{id}/stats/{overview|funnel|applications|who-applies|demand}`), doc 10 (what and why, privacy).

## 1. Layout (built, rebuilt 2026-12-24 after the approved mock)

The page follows the mock the owner approved on 2026-12-23 ([docs/mocks/istatistikler-mock.html](../mocks/istatistikler-mock.html)). `src/views/panel/StatsView.vue`; API in `src/api/stats.ts`; pure helpers and their tests in `src/stats/` (`cards.ts` for the tiles, steps, donut slices and course rows); the SVG parts in `src/components/stats/` (`StatCard`, `FunnelSteps`, `BarChart`, `BarList`, `DonutChart`). No chart library.

```
İstatistikler
(Son 7 gün) (Son 30 gün) (Son 90 gün) (Son 1 yıl)   [Tüm kurslar v]

[Aramada görüldü 1.240 +%18 …] [Sayfası açıldı 310] [Başvuru 28 +4] [Kabul edildi 20]

● Görüntülenme ve başvuru              ● Haftalık başvurular
  Aramada görüldü → Sayfası açıldı →     bars with their number on top,
  Başvurdu → Kabul edildi, bars and      the current week in music yellow
  "↓ %25 bir sonraki adıma geçti"

● Kurslara göre
  Kurs | Görüntülenme (mini bar) | Başvuru (mini bar) | Başvuru oranı | Kabul

● Başvuruların durumu (donut)   ● Yaş grupları (bars)   ● Cinsiyet (donut)

● Bölgenizde talep
  most searched branches in the kurum's districts (bars), accessibility line
```

- **Every card keeps its title and sub line** (`StatCard`). While loading it shows a skeleton, on failure its own "Tekrar dene", and when the answer has nothing to draw it says **"Yeterli veri yok"** under the title (owner 2026-12-24). The old one-sentence "new kurum" page is gone: a new kurum sees every card with its title and "Yeterli veri yok".
- **Address:** `?period=7|30|90|365` (a select; default 30, left out of the address; 180 is no longer offered and falls back to 30) and `?course=<id>` (drafts are not offered). Changing the period or the course reloads every part. The year is summed by month (the card is then "Aylık başvurular"), the rest by week.
- **Tiles:** seen in search, page opened and applications come from the funnel `total`, with the change against `previousTotal` (a percent for views, a plain difference for applications; nothing when the period before was 0; green up, red down). "Kabul edildi" is `acceptedEver` from the applications part.
- **Görüntülenme ve başvuru:** the mock's four steps; "Kabul edildi" is the accepted count of the period's applications. Every bar is sized against "Aramada görüldü"; the share between two steps is text.
- **Weekly bars:** `BarChart` (own SVG, full card width): y axis, thinned date labels, the number on top of every bar up to 14 bars, the last bucket in `--d3-type-music`, a tooltip on hover and focus, arrow keys move between bars, and a spoken summary. The separate week table was dropped for the mock; the numbers stay on the bars and in the tooltips.
- **Kurslara göre:** one row per course with something in the period, most viewed first. Page opens and the rate come from the funnel's `courses`; applications and "Kabul" (`acceptedViaApp`) from `overview` (not gated). Without the funnel (Başlangıç) the views and rate columns are left out.
- **Donuts** (`DonutChart`): the status of the period's applications (Gönderildi, İnceleniyor, Seçme bekleniyor, Kabul edildi, Kabul edilmedi, the rest as "Diğer") with the acceptance line under it, and gender (Kadın education blue, Erkek crafts). The legend names every slice with its number and share, the SVG has a spoken summary, hover dims the other pieces. Gender shows "Yeterli veri yok" when either side is hidden.
- **Yaş grupları:** ages (and grades for Eğitim; the API sends `null` grades when no course is Eğitim) as bars with their numbers; a hidden bucket says "Yeterli veri yok" in its row, with the 5-person note. When the API merged everything into one group (for example "0+ yaş" with few applicants) the card says "Yeterli veri yok": one bar says nothing about age.
- **Bölgenizde talep:** the most searched branches in the kurum's districts, the districts named in the sub line, plus the accessibility line. Days and the unmet-demand table of the old page are not in the mock and were dropped from the page (the API still sends them).
- **Colours:** the cards use the Design 3.0 type colours like the mock; the dot before a card title is the panel's section-heading dot, and the donut legend swatches are the key to the ring. No other dots.
- **Plan gating:** `planAccess.hides` leaves out the funnel cards and the demand card for a plan without them; when the API still answers 403 `PLAN_FEATURE_NOT_INCLUDED`, that card shows "Bu bölüm planınızda yok…" and the rest still work.

## 2. What the API cannot give (so the page does not show it)

- **Applications by week split into Kabul / Ret / Bekleyen:** doc 22 has only the current status of the whole period's cohort (`applications.total.byStatus`) and a weekly series of the submitted count (in the funnel series). So the page shows weekly submitted counts plus a status table, not three lines.
- **Applicants by district:** `who-applies` has age bands, grades, gender and support needs only. No district split exists.
- **Support needs** (counts only, in the API) is not shown yet; the response/tryout/retention numbers and the per-course overview table, `priceContext` are in the API but not on the page yet. The funnel shows the previous period's number under each step.
- **Hours of peak demand** and **grade demand for Eğitim:** not in `demand_daily` (doc 22 section 7).
- "Dışa aktar" (export) comes with doc 24 later.

**Wording (2026-12-18):** the first section is headed "Görüntülenme ve başvuru sayıları" (was "Görünürlük"); the plan feature STATS_FUNNEL is "İstatistiklerde görüntülenme ve başvuru sayıları", because "başvuru hunisi" is not meaningful in Turkish.

## 3. Later

**Later: a visual İstatistikler (owner 2026-12-23), web and Android.** Redo the page as clear, plain charts: bar charts, circle (donut) charts and similar, good-looking and simple, few words, no clutter. Show the views of each course (görüntülenme sayısı; the API already counts views, doc 22 overview / funnel) next to its applications. Same design on the web panel and the Android İstatistikler page. Not started; do it after the Android panel steps. **Design chosen (owner 2026-12-23):** build it like docs/mocks/istatistikler-mock.html (kursbul-vue-ui): top tiles with change against the previous period, Görüntülenme ve başvuru steps, weekly bars, Kurslara göre (views, applications, rate, accepted), status and gender rings, age and demand bars; type colours with every number written next to its colour.

## Excel (2026-12-26)

"Excel’e aktar" (green) on the title row downloads the period on the page: `GET /providers/{id}/exports/stats.xlsx?from=&to=` (API doc 24). The file always has every course; when a course is chosen on the page, the message says so. Counts only, so there is no KVKK tick. 429 has its own words (30 files an hour).

**PDF indir (2026-12-28):** beside Excel, `GET /providers/{id}/exports/summary.pdf?from=&to=`, the summary of the same period; hidden in Başlangıç (`REPORT_PDF`).

**Owner 2026-12-27:** the period and the course are two selects at the left, like the filters of every list. The Excel file of this page is the only one with charts (API doc 24 section 4a).
