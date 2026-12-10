# Tab: Üyelik (panel, Kurum area)

Route `/panel/provider/membership` (`/panel/membership` redirects there); menu item **Üyelik** under **Kurum**, also in the phone menu. Read only. Frame and the first description: [panel-provider.md](panel-provider.md) section 4. API: doc 27, `GET /providers/{id}/membership`.

Shows:
- the plan in words (Başlangıç, Profesyonel, Ücretsiz dönem, Varsayılan), the state, the end date (free period or paid), auto-renew, the store (App Store / Google Play) and "purchased by you";
- what the plan allows with the numbers in use (team members, published courses, locations);
- **Planlar neleri içerir?** a plain two-column list, Başlangıç and Profesyonel. The API only returns the caller's own entitlements, so the list is static (`src/panel/planFeatures.ts`) and must follow doc 27. The paid plan in force is marked "Planınız"; in the free period a note says every Pro feature is open. No prices;
- **how to buy:** "Üyelik Kursbul uygulamasından (iOS / Android) alınır." No buy button (store rules);
- while `enforce` is false a calm note: all features are open to everyone, memberships start when the apps are released.

Links here: the four plan notices (Yoklama, Aidat, Malzeme, Öğrenciler: "Üyelik sayfası") and the Genel bakış membership line (only while enforce is on and something needs attention).

Strings: top-level `membership` in `src/i18n` (the older plan words stay in `provider.membership`). Tests: `src/views/panel/membershipView.test.ts`.
