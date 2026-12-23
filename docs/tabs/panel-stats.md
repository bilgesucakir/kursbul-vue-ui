# Tab: İstatistikler (panel statistics)

**Used by:** [provider side](../sides/provider.md) only (panel menu; on the phone inside the Kurum tab). **UI step 10.**

Route `/panel/stats`. API: doc 22 (`GET /providers/{id}/stats/{overview|funnel|applications|who-applies|demand}`), doc 10 (what and why, privacy).

## 1. Layout (built)

`src/views/panel/StatsView.vue`; API in `src/api/stats.ts`; pure helpers and their tests in `src/stats/`; the small SVG parts in `src/components/stats/` (`BarList`, `FunnelBars`, `BarChart`). No chart library.

```
İstatistikler
Dönem: [Son 30 gün v]  Kurs: [Tüm kurslar v]

Görünürlük
  Aramada görüldü 1.240 ── %25 bir sonraki adıma geçti ── Sayfası açıldı 310 ── ... ── Başvurdu 28

Başvurular
  bar chart per week or month (SVG: y axis with whole-number ticks and faint gridlines, date labels under the bars) + the same numbers as a table, then the current status of the applications as a table

Kimler başvuruyor
  age groups, grades (Eğitim) and gender as bars with their numbers

Talep
  most searched branches, days, unmet demand table, accessibility
```

- **Address:** `?period=7|30|90|180|365` (default 30, left out of the address) and `?course=<id>` (drafts are not offered; they have no numbers). Changing a select changes the address and reloads every part. Periods of 180 days or more are summed by month, the others by week.
- **Every part loads on its own** (SkeletonRows, own "Tekrar dene").
- **Every chart has its numbers in text or in a table:** funnel steps and shares are text, the weekly bars have a table with the same numbers, the bar lists print each number. The SVG has `role="img"` and a spoken summary. The applications chart (`BarChart`, own SVG, width follows the container, height 220px) has a y axis (whole numbers 0 to a nice top, at most 5 ticks), x labels ("30 Kas", "30 Nov"; month name for monthly buckets) thinned by `labelStep` so they never touch, rounded `--primary` bars (a zero bucket is a small faded stub), and a tooltip "7 Ara 2026: 2 başvuru" on hover and focus (one tab stop, arrow keys / Home / End move between bars). Helpers and tests: `src/stats/axis.ts`, `stats.test.ts`, `components/stats/barChart.test.ts`. The "En çok: n" footer is gone; the y axis shows the scale. No gradients, no colour per category.
- **Small groups:** a bucket or count the API marks `suppressed` shows "Yeterli veri yok" (never a number), with a note about the 5-person rule. Merged age buckets come from the API as they are.
- **Plan gating:** funnel and demand answer 403 `PLAN_FEATURE_NOT_INCLUDED` when plans are enforced; that part shows "Bu bölüm planınızda yok…", the others still work (the weekly chart needs the funnel series, so it is missing then; the status table stays).
- **New kurum:** when there are no applications and the funnel is all zero, the page shows only "İlk başvurular geldikçe istatistikler burada görünecek." plus Talep (demand does not depend on the kurum's own data).

## 2. What the API cannot give (so the page does not show it)

- **Applications by week split into Kabul / Ret / Bekleyen:** doc 22 has only the current status of the whole period's cohort (`applications.total.byStatus`) and a weekly series of the submitted count (in the funnel series). So the page shows weekly submitted counts plus a status table, not three lines.
- **Applicants by district:** `who-applies` has age bands, grades, gender and support needs only. No district split exists.
- **Support needs** (counts only, in the API) is not shown yet; the response/tryout/retention numbers and the per-course overview table, `priceContext` are in the API but not on the page yet. The funnel shows the previous period's number under each step.
- **Hours of peak demand** and **grade demand for Eğitim:** not in `demand_daily` (doc 22 section 7).
- "Dışa aktar" (export) comes with doc 24 later.

**Wording (2026-12-18):** the first section is headed "Görüntülenme ve başvuru sayıları" (was "Görünürlük"); the plan feature STATS_FUNNEL is "İstatistiklerde görüntülenme ve başvuru sayıları", because "başvuru hunisi" is not meaningful in Turkish.

## 3. Later

**Later: a visual İstatistikler (owner 2026-12-23), web and Android.** Redo the page as clear, plain charts: bar charts, circle (donut) charts and similar, good-looking and simple, few words, no clutter. Show the views of each course (görüntülenme sayısı; the API already counts views, doc 22 overview / funnel) next to its applications. Same design on the web panel and the Android İstatistikler page. Not started; do it after the Android panel steps. **Design chosen (owner 2026-12-23):** build it like docs/mocks/istatistikler-mock.html (kursbul-vue-ui): top tiles with change against the previous period, Görüntülenme ve başvuru steps, weekly bars, Kurslara göre (views, applications, rate, accepted), status and gender rings, age and demand bars; type colours with every number written next to its colour.
