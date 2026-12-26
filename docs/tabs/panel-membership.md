# Tab: Üyelik (panel, Kurum area)

Route `/panel/membership` (the old `/panel/provider/membership` redirects there); menu item **Üyelik** straight under the panel, not under **Kurum** (owner 2026-12-23; Başlangıç and Pro alike), also in the phone menu. Read only. Frame and the first description: [panel-provider.md](panel-provider.md) section 4. API: doc 27, `GET /providers/{id}/membership`.

Shows:
- the plan in words (Başlangıç, Profesyonel, Varsayılan), with "· ücretsiz ay" while it is in its free month ("Başlangıç · ücretsiz ay"; API `freeTrial`, V38), the state, the end date ("Ücretsiz ay … tarihinde bitiyor." or the paid end), auto-renew, the store (App Store / Google Play) and "purchased by you";
- what the plan allows with the numbers in use (team members, published courses, locations);
- **Plan detayları** a plain two-column list, Başlangıç and Profesyonel. The API only returns the caller's own entitlements, so the list is static (`src/panel/planFeatures.ts`) and must follow doc 27. The paid plan in force is marked "Planınız". The table uses the shared `table-lined` look and the Profesyonel column is tinted and bold, Başlangıç plain. No prices;
- **how to buy:** "Üyelik Kursbul uygulamasından (iOS / Android) alınır." No buy button (store rules);
- the plan is a tinted card: its name large, the end date as a clear line. No banner and no note about launch or the free month. The compare table marks the plan as theirs in its free month too.

Links here: the four plan notices (Yoklama, Aidat, Malzeme, Öğrenciler: "Üyelik sayfası") and the Genel bakış membership line (only while enforce is on and something needs attention).

Strings: top-level `membership` in `src/i18n` (the older plan words stay in `provider.membership`). Tests: `src/views/panel/membershipView.test.ts`.

**Plan card (owner 2026-12-26), the same as Android:** Profesyonel is a full blue card with a yellow badge (sparkle icon and the plan name); Başlangıç is a plain card with a quiet badge. Under the badge: "Ücretsiz ay" or the state, then the end date, renewal, store and buyer. Without a plan there is no badge.

**Review fixes (2026-12-12):** the plan card and "Planınızın izin verdikleri" are as wide as the Plan detayları table (`--w-text`); the tinted Profesyonel column is one straight block (only its two outer ends are rounded). The Kurum pages in the left menu sit on a slightly greyer block.

**Owner UI fixes (2026-12-18):** the plan card, the limits and the plan comparison use the full panel content width like the other panel pages (they were capped at 680px). The plan feature STATS_FUNNEL reads "İstatistiklerde görüntülenme ve başvuru sayıları" (EN "View and application numbers in statistics"); the stats section is headed "Görüntülenme ve başvuru sayıları".

**Owner fix (2026-12-24):** Ekip üyesi in the Profesyonel column says "En çok 10" (the real `MAX_MANAGERS` limit, the same number Plan limitleri shows), not "Birden çok kişi".
