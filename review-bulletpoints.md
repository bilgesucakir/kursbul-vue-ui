# Web review 2026-12-12

From the owner's "Web app reviews.pdf" (8 pages, mixed Turkish and English, screenshots with notes under each). Checklist only: nothing is fixed yet. 30 items, in the PDF's order.

---

## W1. Login page: big two-colour "kursbul" and a purpose sentence
- **Talep:** (PDF p.1, login card screenshot) "This is good but I think we need over this box, kursbul with 2 colors and a sentence that explains the apps purpose. Think about other login pages of websites."
- **Where:** `/login`; `src/layouts/AuthLayout.vue` (the shell of all sign-in pages) and `src/views/LoginView.vue`.
- **What to change:** Above the login card put a large wordmark "kursbul" in the two brand colours (the same split as the header: `t.brand.slice(0, -3)` plus the accent `<span>`), and under it one short sentence saying what Kursbul is (new i18n key in `tr.ts` and `en.ts`, polite "siz" style). Look like a normal sign-in page: wordmark, sentence, then the card, centred.
- **API change:** none
- **Questions:** Only the login page, or all `AuthLayout` pages (register, forgot password, social sign-up)? The layout is shared, so doing it there gives all of them the same top.
- **State:** ✅ Done: `AuthLayout` (login, register, forgot password, social sign-up, all share it) now has a big two-colour wordmark (links home) and one purpose sentence (`t.authPurpose`, tr + en) above the card; the old small header is gone. Files: `src/layouts/AuthLayout.vue`, `tr.ts`, `en.ts`, `src/layouts/frames.test.ts`.

## W2. Header: swap "Hesap" and the bell
- **Talep:** (p.1, crop of "DK Hesap" and the bell with a count) "Swtich these two"
- **Where:** `src/components/SiteHeader.vue` (`.bell`, `.actions`, `.account`; the CSS `order` rules near line 282 for the narrow layout).
- **What to change:** Put the bell on the left and the "Hesap" account button on its right (they are swapped now), on desktop. Check the phone layout still reads well.
- **API change:** none
- **Questions:** Assumed "these two" = Hesap and the bell. If the owner meant Hesap and the TR/EN switch, say so (W3 moves the TR/EN switch anyway).
- **State:** ✅ Done: on desktop the order is now links, bell, then Hesap (the menu and actions dissolve into the header row with `display: contents` and CSS `order`); on phones Hesap is inside the folded menu and the bell next to Menü, unchanged. File: `src/components/SiteHeader.vue` (+ test in `adminMenu.test.ts`).

## W3. Move the TR / EN language switch to the bottom of the page
- **Talep:** (p.1, crop of "TR EN") "I think this shold be somewhere else. Maybe bottom of the body? It shoud be better"
- **Where:** `src/components/LanguageSwitch.vue`, used in `src/components/SiteHeader.vue` and `src/layouts/AuthLayout.vue`; footer in `src/layouts/PublicLayout.vue`.
- **What to change:** Take `LanguageSwitch` out of the header and put it in the footer (`.site-footer`, next to the legal links and the support line). Only `PublicLayout` has a footer today; `PanelLayout`, `AdminLayout` and `AuthLayout` have none, so decide where the switch goes there (a small shared footer component is the clean way). Keep it reachable on the login page, where a signed-out visitor needs it.
- **API change:** none
- **Questions:** Should the panel (kurum) and auth pages get a footer too, or only the public pages?
- **State:** ✅ Done: the TR/EN switch is out of the header. Public pages: in the footer (`PublicLayout.vue`). Auth pages: a small footer with only the switch (`AuthLayout.vue`, they have no header any more). Panel and admin panel (no footer): inside the Hesap menu (`SiteHeader.vue`, `[data-test=account-lang]`). Tests: `frames.test.ts`, `adminMenu.test.ts`.

## W4. "Kurum sayfanızda şöyle görünür" becomes "Önizleme"
- **Talep:** (p.1, working-hours preview box) "Should be "önizleme""
- **Where:** `/panel/provider` (Kurum > Bilgiler); text `t.provider.hours.preview` in `src/i18n/tr.ts` (line ~1515), shown by `src/components/panel/WorkingHoursPicker.vue` (line ~122).
- **What to change:** Change the text to "Önizleme" (and the English one in `en.ts`, e.g. "Preview").
- **API change:** none
- **State:** ✅ Done: `t.provider.hours.preview` is now "Önizleme" (EN "Preview"). Files: `tr.ts`, `en.ts`, `providerInfoView.test.ts`.

## W5. Age range: one title "Yaş aralığı (isteğe bağlı)", labels "Minimum yaş" / "Maksimum yaş", dash centred
- **Talep:** (p.1, "En küçük yaş (isteğe bağlı) - En büyük yaş (isteğe bağlı)") "Say yaş aralığı (isteğe bağlı) and remove (isteğe bağlı) part from en küçük yaş en büyük yaş. also en küçük yaş: minimum en büyük yaş: maksimum switch the naming as this. Make sure - is same distance to both"
- **Where:** `/panel/provider`; `src/views/panel/ProviderInfoView.vue` (the `field-row ages` block, lines ~202-210). The same labels are in the admin form `src/components/admin/records/ProviderEditForm.vue`; i18n keys `t.provider.info.ageMin` / `ageMax` (`tr.ts` ~1534).
- **What to change:** Add one heading over the two fields: "Yaş aralığı (isteğe bağlı)". Remove the "(isteğe bağlı)" suffix from each field (drop the `optional` prop on these two `FormField`s). Rename the labels to "Minimum yaş" and "Maksimum yaş". Make the "–" sit at equal distance from both inputs (same gap each side, centred on the inputs, not on the label row).
- **API change:** none
- **Questions:** The note says "en küçük yaş: minimum, en büyük yaş: maksimum". Read as: rename to "Minimum yaş" / "Maksimum yaş". Is that right, or just "Minimum" / "Maksimum"? And should the course form (`CourseInfoTab.vue`, `t.courses.ageMin`) and the search filter ("Yaş") follow, or only the kurum page?
- **State:** ✅ Done: one group title "Yaş aralığı (isteğe bağlı)" (a `fieldset.age-range`) over the two fields, no per-field "(isteğe bağlı)", labels "Minimum yaş" / "Maksimum yaş" (EN Minimum age / Maximum age). The two boxes are equal-width grid columns with the dash in its own centre column, so it is the same distance from both. Applied to the kurum page, the admin provider form and the course form (course form: group title "Yaş aralığı", Maksimum keeps its optional mark because Minimum is required there); the search filter uses a different component and is unchanged. Shared CSS `.age-range` in `main.css`. Files: `ProviderInfoView.vue`, `ProviderEditForm.vue`, `CourseInfoTab.vue`, `main.css`, `tr.ts`, `en.ts`, `providerInfoView.test.ts`.

## W6. Image hint written once: "Görseller (JPEG veya PNG, en çok 10 MB.)"
- **Talep:** (p.2, Görseller section with Logo and Kapak fotoğrafı, each with the hint) "JPEG veya PNG, en çok 10 MB. ... don't write this twice, write Görseller (…) just once"
- **Where:** `/panel/provider`; `src/views/panel/ProviderInfoView.vue` (section `sec-images`, heading line ~218) and `src/components/panel/ImageUpload.vue` (line ~51 prints `t.provider.info.imageHint` under every image).
- **What to change:** Show the hint once, in the section heading: "Görseller (JPEG veya PNG, en çok 10 MB)". Remove it from `ImageUpload` (or add a prop to hide it). Check other users of `ImageUpload`.
- **API change:** none
- **State:** ✅ Done: heading is now "Görseller (JPEG veya PNG, en çok 10 MB)" (`t.provider.info.imagesTitle`), the hint under each picture is gone (`ImageUpload.vue`, only used on this page; `imageHint` key removed). Test added in `providerInfoView.test.ts`.

## W7. Key people: say that the name is public
- **Talep:** (p.2, quoted text "Telefon ve e-postalar yalnızca kurum yöneticileri görür." from /panel/provider) "Add here ad soyad bilgisi herkese açıktır"
- **Where:** `/panel/provider`, section "Kilit kişiler"; `src/views/panel/ProviderInfoView.vue` (line ~268) with `t.provider.info.keyPeopleIntro` (`tr.ts` ~1565).
- **What to change:** Extend the intro to something like "Ad soyad bilgisi herkese açıktır. Telefon ve e-postaları yalnızca kurum yöneticileri görür." (and English).
- **API change:** **Possibly.** Today the API never returns key people to the public (`docs/18-api-search.md` line 116: "Never returned: ... key people"; `docs/15-api-providers.md` says phone and email only to managers). If the name really must be public, the public provider page needs `keyPeople [{name, title}]` (no phone/email), and the web provider page `src/views/search/ProviderView.vue` must show them. Docs to update: `docs/18-api-search.md` (provider page fields and the "Never returned" rule), `docs/15-api-providers.md`, `docs/02-provider-and-course.md`.
- **Questions:** Decision: is the name already public (then the owner is wrong and the text would lie), or should the public page start showing key people names and titles? Only the text change is safe until this is decided.
- **State:** ✅ Done: owner chose private (no API change). `t.provider.info.keyPeopleIntro` now says the people are seen only by the team in the kurum panel and not shown publicly (`src/i18n/tr.ts`, `en.ts`).

## W8. Map coordinates left aligned
- **Talep:** (p.2, "41.01511, 28.98503   Pini kaldır" over the map) "Do coordinate left aligned"
- **Where:** `/panel/provider/locations`; `src/components/map/MapPicker.vue` (`.map-top` uses `justify-content: flex-end`).
- **What to change:** Put the coordinates at the left edge (align with the map's left edge), "Pini kaldır" stays on the right or follows the coordinates (keep it on the right).
- **API change:** none
- **State:** ✅ Done: coordinates now at the left edge, "Pini kaldır" stays on the right (`justify-content: space-between`). File: `src/components/map/MapPicker.vue`.

## W9. Nearby stops list: pagination, 5 per page, with page numbers and < > arrows
- **Talep:** (p.3, "800 m içindeki duraklar" long checkbox list) "This works great but we need pagination here show 5 by 5 bottom show pages and put <> arrows"
- **Where:** `/panel/provider/locations`; `src/components/panel/TransitStopsEditor.vue` (the `suggestions` list).
- **What to change:** Show the suggested stops 5 at a time. Under the list show page numbers with "<" and ">" arrows. The ticked stops must stay ticked when you change pages (the `ticked` set already lives outside the list). The shared `src/components/ui/PagerNav.vue` is route-query based, so either add a local mode (v-model page, no router) or a small second component; keep the look the same as W11.
- **API change:** none (the stops come from the map tiles, the paging is in the browser)
- **State:** ✅ Done: suggested stops show 5 per page with the shared `PagerNav` in its new local mode (`v-model:page`), same look as W11; ticks live outside the list and stay across pages; page resets on a new suggestion search; the pager only appears when there is more than one page (list of 5 or fewer). Files: `TransitStopsEditor.vue`, `TransitStopsEditor.test.ts`.

## W10. Spacing around "Seçili durakları kaydet"
- **Talep:** (p.3, button and "© OpenStreetMap contributors") "Over the button too much space, below the bottom too little space"
- **Where:** `src/components/panel/TransitStopsEditor.vue` (`.rows` margin-bottom, the `.credit` line).
- **What to change:** Less space between the list and the button, more space between the button and the "© OpenStreetMap contributors" line.
- **API change:** none
- **State:** ✅ Done: less space between list and pager/button (`.suggestions .rows` margin s1, pager padding s1/s3), more space above the © OpenStreetMap line (`.credit` margin-top s4). File: `TransitStopsEditor.vue`.

## W11. Search page: pagination always shown, "<" "1" ">" with disabled arrows; page size as a parameter
- **Talep:** (p.4, end of the course search results) "I told you do pagination on search page. If there si only one page just say 1 as paghes at bottom. Disabled <> arrows. Do change in api if needed. page size should de a param too (mobile apps might come to the api with diff page size, and web app could come to the api with diff page size)"
- **Where:** `/courses`; `src/views/search/CoursesView.vue` (renders `PagerNav` at line ~348) and `src/components/ui/PagerNav.vue`.
- **What to change:** The pager is hidden today when there is one page (`v-if="totalPages > 1"`) and uses "Önceki / Sonraki" text. Make it always visible on the search page: "<" and ">" arrow buttons (disabled when there is no previous/next page) around the page numbers, and "1" when there is a single page. Keep the 1 … 4 5 6 … 20 shortening. Page size: the web already sends `size` (`PAGE_SIZE` = 20 in `src/search/filters.ts`, `searchParams(filters, page, size)`); keep it a named parameter and allow a different value from the caller.
- **API change:** none. The API already takes `page` (from 0) and `size` (1 to 50, default 20; 400 above 50) on `GET /api/v1/courses/search` (`docs/18-api-search.md`, lines ~59-62). Only note in the doc that web and mobile may use different sizes.
- **Questions:** Should the always-visible "<1>" pager be used on every list (messages, students, admin lists...) or only on the search page? Since `PagerNav` is shared, doing it everywhere keeps one look. Recommended: everywhere.
- **State:** ✅ Done: `PagerNav` now always shows when there is at least one page: arrow buttons (chevron icons, aria-label Önceki/Sonraki, disabled when there is no neighbour) around the numbers, "1" for a single page; every list that uses it gets it. New local mode (`page` prop + `update:page`, no router) for lists inside a page. Page size stays a per-list named value (search: `PAGE_SIZE` default in `src/search/filters.ts`, `searchParams(filters, page, size)`), no API change. Files: `src/components/ui/PagerNav.vue`, `PagerNav.test.ts`, `searchViews.test.ts`.

## W12. Search filters: two "Temizle", keep one
- **Talep:** (p.4, filter panel header "Temizle" and the chips row "Tüm filtreleri temizle") "There is 2 temizle. One is enough."
- **Where:** `/courses`; `src/components/search/SearchFilterPanel.vue` (line ~147, `t.search.clearFilters` = "Temizle") and `src/components/search/ActiveFilters.vue` (line ~76, `t.search.clearAllFilters` = "Tüm filtreleri temizle").
- **What to change:** Remove one of the two buttons. Suggested: keep the chip-row "Tüm filtreleri temizle" next to the chips it clears, and drop the panel-header "Temizle" (or the other way round). Check the phone layout (the panel is a drawer there) before removing.
- **API change:** none
- **Questions:** Which one stays? (On a phone the chips row may be hidden while the panel is closed.)
- **State:** ✅ Done: kept the panel's "Temizle" (with the filters' header), removed the chip-row "Tüm filtreleri temizle" and its i18n key. Files: `ActiveFilters.vue`, `tr.ts`, `en.ts`, `searchViews.test.ts`.

## W13. Kurum sub-menu: slightly greyer background so the sub-items are clear
- **Talep:** (p.5, left menu with Kurum > Bilgiler, Konumlar, Ekip, Üyelik, Ayarlar) "A bit hard to understand which are kurum's alt seçenekler. Maybe you can give background slightly garyer."
- **Where:** All `/panel/...` pages; `src/layouts/PanelLayout.vue` (`.sub`, `.section-open`, lines ~200-221).
- **What to change:** Give the Kurum sub-list (`.sub`) a slightly different (greyer) background block with the radius, so it reads as a group under "Kurum". No border or divider (kursbul design system). Check the narrow layout, where the sub-items sit in the same row.
- **API change:** none
- **State:** ✅ Done: the pages under Kurum (`.sub`) now sit on a slightly greyer block (`--field`, card radius, no border) in the left menu; on narrow screens the same block sits in the scrolling row. File: `src/layouts/PanelLayout.vue` (CSS only).

## W14. Üyelik: plan card and "Planınızın izin verdikleri" as wide as the table
- **Talep:** (p.5, Üyelik page) "Make width same by first 2 component wider"
- **Where:** `/panel/provider/membership`; `src/views/panel/MembershipView.vue` (`.plan-card` and `.limit-rows` use `--w-form`, `.compare` uses `--w-text`).
- **What to change:** The plan card and the "Planınızın izin verdikleri" card are narrower than the "Plan detayları" table. Give all three the same width (use the table's `--w-text`).
- **API change:** none
- **State:** ✅ Done: the plan card and the "Planınızın izin verdikleri" card use `--w-text`, the same as the Plan detayları table. File: `MembershipView.vue` (CSS only).

## W15. Üyelik table: remove the odd rounded corners on the Profesyonel column
- **Talep:** (p.6, crop of the Profesyonel column) "What are these radius broders fix them"
- **Where:** `/panel/provider/membership`; `src/views/panel/MembershipView.vue` (`.compare .pro-col`) with the shared table rules in `src/styles/main.css` (lines ~232-233: `td:first-child` / `td:last-child` get a radius; `.table-lined`).
- **What to change:** The last column's cells each get their own rounded right corners, and the tinted Profesyonel column also looks to stick out past the frame. Make the tinted column one straight block (no radius on the inner cells; round only the very top and bottom ends if at all) and keep it inside the table frame.
- **API change:** none
- **State:** ✅ Done: the shared table rule's rounded first/last cells are undone for `.compare`, so the tinted Profesyonel column is one straight block; only its top-right and bottom-right ends are rounded (same radius as the frame), and the row hover no longer breaks the tint. File: `MembershipView.vue` (CSS only).

## W16. Course "Yoklama" tab: move "Yoklama al" closer
- **Talep:** (p.6, Yoklama tab screenshot) "Yoklama al butonu çok uzak daha yakına koy."
- **Where:** `/panel/courses/:id/attendance`; `src/views/panel/course/CourseAttendanceTab.vue` (`.head`, `justify-content: space-between`, button at the far right).
- **What to change:** Put the "Yoklama al" button right next to the "Yoklama" heading (small gap) instead of the far right edge.
- **API change:** none
- **Questions:** Next to the heading, or inside the grey card from W17 (top-right of the card)? Assumed next to the heading.
- **State:** ✅ Done: judged from the screenshot: "Yoklama al" now sits right next to the "Yoklama" heading (gap, not space-between). File: `CourseAttendanceTab.vue`.

## W17. Course "Yoklama" tab: filter and list inside a slightly greyer card, "Excel'e aktar" outside
- **Talep:** (p.6, Yoklama tab) "Ayrıca yine bize o div background lazım böyle dağınık duruyor ... Şu kısım hafif daha gri bir backgroundda olmalı. Excel'e aktar dışta kalmalı"
- **Where:** `/panel/courses/:id/attendance`; `src/views/panel/course/CourseAttendanceTab.vue` (the `.range` form, the list or empty state), `.surface` class.
- **What to change:** Wrap the date-range filter and the list/empty state ("Henüz yoklama alınmamış...") in one slightly grey card (the `.surface` look used on other pages), so it stops looking scattered. The "Excel'e aktar" button (`.excel-row`) stays outside, under the card.
- **API change:** none
- **State:** ✅ Done: the date-range/student filter and the list or empty state sit in one `.surface` card (`[data-test=att-card]`); the session list lost its own white box; the pager sits under the card; "Excel'e aktar" stays outside under it. Test added in `attendanceViews.test.ts`.

## W18. Course "Yoklama" tab: "Filtrele" button sits too low
- **Talep:** (p.6, Tarih aralığı + Filtrele) "Filtrele butonu aşağıda kalmış"
- **Where:** `/panel/courses/:id/attendance`; `src/views/panel/course/CourseAttendanceTab.vue` (`.range`, `.range-actions`).
- **What to change:** Align the "Filtrele" button with the date input (same height and same baseline, both bottom-aligned to the field box).
- **API change:** none
- **State:** ✅ Done: from the screenshot the button was ~13px lower than the date box because FormField's own bottom margin beat the row's `margin-bottom: 0`; fixed with the doubled-class rule (`.form-field.form-field`, same trick as main.css). File: `CourseAttendanceTab.vue`.

## W19. "Ödeme hatırlatması" as a switch, not "Kapalı" text and an "Aç" button
- **Talep:** (p.6, Aidat tab: "Kapalı [Aç]" and the help line) "ödeme hatırlatması bir switch button olmalı. Böylece kapalı textine ve aç butonuna gerek kalmaz ... ödeme hatırlamas switch_button should be right aligned right over the backgrounded div, read down:" (continues on p.7, see W20)
- **Where:** `/panel/courses/:id/dues`; `src/components/panel/dues/DuesReminder.vue` (shown by `src/views/panel/course/CourseDuesTab.vue`).
- **What to change:** Replace the "Kapalı" text and the "Aç" / "Kapat" buttons with a switch (toggle). Title "Ödeme hatırlatması" on the left, the switch on the right, placed right above the grey card from W20 and right aligned. Switch on: show the two day selects (start day, end day) with "Kaydet"; switch off: call the remove endpoint (same as "Kapat" now). Keep the help line. Needs an accessible switch (`role="switch"`, `aria-checked`, label); there is no switch component yet, so add one (`src/components/ui/`), also reusable elsewhere. Without write access (no plan feature) show it disabled.
- **API change:** none (uses the existing `PUT` and `DELETE .../courses/{courseId}/dues/reminder`, `docs/33-api-dues.md`)
- **Questions:** When the switch is turned on, save at once with the default 1 to 5, or wait for "Kaydet"? Assumed: show the selects and wait for "Kaydet" (as now).
- **State:** ✅ Done: new accessible `SwitchField` (`src/components/ui/SwitchField.vue`, button with role="switch", aria-checked, named by the visible title, disabled state, 40/44px hit area, focus ring from the global rule). "Ödeme hatırlatması" title left and the switch right above the card; the "Kapalı" text and the Aç / Kapat / Vazgeç buttons and their i18n keys are gone. On: the day selects with Kaydet (nothing saved until Kaydet); off while saved: DELETE at once with the existing "Hatırlatma kapatıldı." message; off while only opened: just closes. Without write access: disabled switch plus the saved-days line. Help line kept. Files: `SwitchField.vue`, `DuesReminder.vue`, `tr.ts`, `en.ts`, `duesViews.test.ts`, `ui.test.ts`.

## W20. Course "Aidat" tab: content in the same grey card
- **Talep:** (p.7, Aidat tab: "0 öğrenci kayıtlı, toplam 0 TL", "Bu dönemde gösterilecek öğrenci yok", "Üyeler sekmesi") "Same here too"
- **Where:** `/panel/courses/:id/dues`; `src/views/panel/course/CourseDuesTab.vue` (summary line, empty state, period picker, lists).
- **What to change:** Same treatment as W17: the summary and the empty state / lists sit in one slightly grey card; the reminder switch (W19) is right aligned just above it. Look at the whole tab (period picker, "Kayıtlı" and "Eksik" blocks) so the card boundaries are consistent.
- **API change:** none
- **State:** ✅ Done: period picker, summary, the Eksik/Kayıtlı blocks and the empty state sit in one `.surface` card (`[data-test=dues-card]`) under the reminder row; inner `.surface` boxes lose their own background inside it so it reads as one card; Excel'e aktar stays outside. File: `CourseDuesTab.vue`.

## W21. Course "Kurs alanı" tab, Duyurular: new layout from the owner's drawing
- **Talep:** (p.7, screenshot with "Kurs alanı", Duyurular/Etkinlikler switch, "Duyuru yaz", empty state; then the owner's drawing) "This shuld be like this im gonna draw. Very bad drawing but keep the colors font etc same im just giving you the düzen. Kurs alanı and duyurular etkinlikler switch in the same level. When duyurular is selected Duyurular is the başlık of the colored alan, and duyuru ekle is the same level as the Duyurular"
- **Where:** `/panel/courses/:id/space`; `src/views/panel/course/CourseSpaceTab.vue` (`.head`, the announcements `section`).
- **What to change:** Top row: "Kurs alanı" on the left and the "Duyurular | Etkinlikler" switch on the right (already there; keep them on one level). Under it one big grey card. Inside the card, top row: the title "Duyurular" on the left and the button on the right on the same level. Rename the button "Duyuru yaz" to "Duyuru ekle" (`t.panelSpace.announcement.write`). The list or the empty state ("Henüz duyuru yok") sits in the card under that row. The new-announcement form opens inside the card.
- **API change:** none
- **State:** ✅ Done: followed the owner's drawing (img60): top row "Kurs alanı" left and the Duyurular | Etkinlikler switch right (unchanged); under it the section title "Duyurular" on the left and "Duyuru ekle" (was "Duyuru yaz", tr + en; with the plus icon, normal button height) on the right on one line, above one big card; the new-announcement form, the list and the empty state sit inside the card (list items are quiet `--sunk` blocks inside it). Files: `CourseSpaceTab.vue`, `tr.ts`, `en.ts`, `courseSpace.test.ts`.

## W22. Course "Kurs alanı" tab, Etkinlikler: same layout, plus the Yaklaşan / Geçmiş filter placed like other pages
- **Talep:** (p.7) "Think the same for etkinlikler ekranı. Would be much better. You can add filter as yaklaşana geçmiş for etkinlikler but make sure the placement of the filter is similar to other pages so same design is preserved."
- **Where:** `/panel/courses/:id/space?view=events`; `src/views/panel/course/CourseSpaceTab.vue` (events `section`, `.bar` with the Yaklaşan / Geçmiş buttons).
- **What to change:** Same card as W21 with the title "Etkinlikler" and the "Etkinlik ekle" button on the right at the same level. The "Yaklaşan / Geçmiş" filter already exists; move it inside the card, in the same place and look as filters on the other pages (a filter row at the top of the card, like the Yoklama and Öğrenciler filters). The list or empty state below.
- **API change:** none (`past` is already a query parameter of the events endpoint, `docs/20-api-course-space.md`)
- **State:** ✅ Done: same layout for Etkinlikler: title "Etkinlikler" left, "Etkinlik ekle" right (same size as Duyuru ekle), then the card; the Yaklaşan / Geçmiş filter is the first row inside the card (same place as the filters of Yoklama and Öğrenciler: top of the box), then the new form, list or empty state. File: `CourseSpaceTab.vue`.

## W23. Öğrenciler: "Tümü / Aktif / Pasif" becomes a select filter between "Kaynak" and "Ara"
- **Talep:** (p.7, Öğrenciler filters: Ad veya soyad, Kurs, Kaynak, Ara, and the chips Tümü 2 / Aktif 1 / Pasif 1) "Here. Tümü-aktif-pasif is another filter. Put it after kaynak and before ara button"
- **Where:** `/panel/students`; `src/views/panel/StudentsView.vue` (the `.search` form, `FilterBar` with `statusItems`, lines ~167-192).
- **What to change:** Remove the chip row (`FilterBar`) and add a "Durum" select (Tümü, Aktif, Pasif) in the form row after "Kaynak" and before the "Ara" button, same look as the other selects. It keeps using the same `status` query value. The counts on the chips (Tümü 2 etc.) go away; if they are wanted, put them in the option text.
- **API change:** none
- **Questions:** Keep the counts in the options ("Aktif (1)")? Assumed no.
- **State:** ✅ Done: the Tümü/Aktif/Pasif chip row is gone; a "Durum" select sits after Kaynak and before Ara (same look as the other selects, applied with Ara like them, same `status` query value). The counts existed on the chips, so they are kept in the option text ("Aktif (5)"), left out when the counts request fails. Files: `StudentsView.vue`, `tr.ts`, `en.ts`, `studentViews.test.ts`.

## W24. Button text: just "Excel'e aktar"
- **Talep:** (p.7, green button "Yoklamayı Excel'e aktar") "Just say excele aktar"
- **Where:** `/panel/students`; `src/views/panel/StudentsView.vue` (line ~235) with `t.attendance.exportAll.open` and `.title` in `src/i18n/tr.ts` (line ~2387-2388) and `en.ts`.
- **What to change:** Change both texts to "Excel’e aktar" (the same as the other export buttons, `attendance.export.open`).
- **API change:** none
- **State:** ✅ Done: `attendance.exportAll.open` and `.title` are now "Excel’e aktar" (EN "Export to Excel"). Files: `tr.ts`, `en.ts`.

## W25. Aidat page: "Göster" button aligned with the fields
- **Talep:** (p.8, Aidat filters "Tarih aralığı | Kurs | Göster") "Align the button"
- **Where:** `/panel/dues`; `src/views/panel/DuesView.vue` (`.range`, `.range-actions`, lines ~216-227, 362-363).
- **What to change:** The "Göster" button sits higher than the inputs. Align it to the bottom of the inputs (same height, same baseline as "Tarih aralığı" and "Kurs"). Same pattern as W18; fix both with one shared rule if possible.
- **API change:** none
- **State:** ✅ Done: from the screenshot the row used top alignment, so the button (no label) sat level with the labels; the row now aligns to the bottom (`.range { align-items: flex-end }`), same result as W18 in Yoklama. File: `DuesView.vue`.

## W26. Aidat "Ödeme durumu": too much space between the heading and its content
- **Talep:** (p.8, "Ödeme durumu" heading, chips, Kurs select, table) "Ödeme durumu and its detail have too much space between"
- **Where:** `/panel/dues`; `src/views/panel/DuesView.vue` (`section#dues-status`, `.status-filters`, `FilterBar`).
- **What to change:** Reduce the gap between the "Ödeme durumu" heading and the filter row / table under it (the Kurs label pushes the row down, and the heading has its own margin).
- **API change:** none
- **State:** ✅ Done: the filter chips and their wrapper are gone (the Kurs label no longer sits on a second line); "Ödeme durumu" has a small gap under it (`#dues-status` margin s2) and the filter row follows directly. File: `DuesView.vue`.

## W27. Aidat "Ödeme durumu": Hepsi / Zamanında ödenenler / Gecikenler as a select like "Kurs", on the same row
- **Talep:** (p.8, chips left, "Kurs" select at the right on a different line) "Also this hepsi-zamanında-geciken should be same as kurs filter as type"
- **Where:** `/panel/dues`; `src/views/panel/DuesView.vue` (`statusFilters` passed to `FilterBar`, lines ~299-308).
- **What to change:** Replace the chips with a select (Hepsi, Zamanında ödenenler, Gecikenler) that looks like the "Kurs" select, with its own label (e.g. "Durum"), on the same row as "Kurs". Same query value as now.
- **API change:** none
- **Questions:** "same as kurs filter as type" is read as "make it a dropdown like Kurs". Or did the owner only want the two controls on one line, keeping the chips? Assumed dropdown (also matches W23).
- **State:** ✅ Done: the Hepsi / Zamanında ödenenler / Gecikenler chips are now a "Durum" select (same look as Kurs) on the same row as the Kurs select; same `paid` / `overdue` query values. Files: `DuesView.vue`, `tr.ts`, `en.ts`, `duesViews.test.ts`.

## W28. Malzeme: search box and "Ara" on the same row
- **Talep:** (p.8, "Geciken iadeler: 1", "Malzeme adı girin" box with "Ara" below it) "Here malzeme ad and ara should be at the same level, ara shouldn't be overflowing to the lower row."
- **Where:** `/panel/equipment`; `src/views/panel/equipment/EquipmentView.vue` (`.toolbar`, `.search`, `flex-wrap: wrap`, input `min(100%, var(--w-field))`).
- **What to change:** Keep the input and the "Ara" button on one line (no wrapping; let the input shrink). The "Geciken iadeler" pill stays on the left. Also check the "Temizle" button that appears after searching.
- **API change:** none
- **State:** ✅ Done: the search form is a non-wrapping row: the box shrinks (`flex: 0 1 var(--w-field)`, `min-width: 0`), "Ara" and the "Temizle" that appears after searching never wrap; the "Geciken iadeler" pill stays on the left. File: `EquipmentView.vue` (CSS only).

## W29. Messages (kurum side): remove the "Sırala" label
- **Talep:** (p.8, "Sırala  En yeni v") "Removbe sırala"
- **Where:** `/panel/messages`; `src/components/chat/ConversationList.vue` (the `label.sort` with `<span>{{ t.chat.sortLabel }}</span>`, line ~42).
- **What to change:** Remove the visible "Sırala" text and keep only the select ("En yeni" ...). Keep an `aria-label` (or visually hidden text) so screen readers still get it.
- **API change:** none
- **Questions:** Assumed the Messages list (the only place where "Sırala" sits inline next to the select). The panel "Başvurular" list has its own "Sırala" label above the select; leave it unless the owner says so.
- **State:** ✅ Done: the visible "Sırala" is removed from the Messages list (the kurum's `/panel/messages`); the select keeps `aria-label` = "Sırala". Panel Başvurular list untouched. Files: `ConversationList.vue`, `messages.test.ts`.

## W30. Message box: send icon with no border and no background, centred; text centred top-to-bottom
- **Talep:** (p.8, green paper-plane icon in a box inside the text area) "I said no border no background for this button. Also it should height ortalamalı. Same for mesajınızı yazın test. Should alt üst ortalamalı"
- **Where:** `/messages`, `/messages/:id`, `/panel/messages`; `src/components/chat/MessageComposer.vue` (`.send`, `textarea`, lines ~85-97); global button styles in `src/styles/main.css`.
- **What to change:** The send button still shows a box with a white border (the CSS says transparent, so a global button border or the focus ring is winning: check `main.css` and `:focus-visible`). Make it only the green icon: no border, no background (hover may tint softly), and vertically centred in the text box (`top: 50%`, translate), not stuck to the bottom. The placeholder "Mesajınızı yazın" and the typed text must also be vertically centred in the box (a textarea does not do this itself: use a one-row auto-growing box with matching padding, or equal top and bottom padding computed from the height).
- **API change:** none
- **Questions:** The white frame may be the keyboard-focus outline, which is an accessibility need. Remove it only on mouse focus (`:focus-visible` stays for keyboard)?
- **State:** ✅ Done: the white frame was the browser's default button border (the `.send` rule never set one): now `border: 0`, no background (hover only brightens the green icon), vertically centred in the box (`top: 50%` + translate); the keyboard `:focus-visible` outline stays. The text box is one auto-growing row with equal top/bottom padding, so the placeholder and typed text are centred top-to-bottom (grows with more lines up to the max height). Files: `MessageComposer.vue`, `messages.test.ts`.

## W31. Public kurum page: "Mesaj gönder" button not aligned with the name
- **Talep:** (added later; screenshot `images/178.png`: logo, "Demo · Kadıköy Voleybol Kulübü", "Kulüp", and the button floating beside the name) "mesaj gönder button is not aligned"
- **Where:** the public kurum page (`/providers/:id`); `src/views/search/ProviderView.vue` (header row) and `src/components/entry/`.
- **What to change:** Put the button on the same line as the name (vertically centred on the title row), at the right end of the header row on wide screens; on narrow screens let it wrap below the name, aligned with the text start.
- **API change:** none
- **State:** ✅ Done: the name and "Mesaj gönder" now share one `.title-row` (name left, button at the right end of the title block, vertically centred on the name; on a narrow screen the button wraps under the name, aligned with the text start, "Kulüp" under the row). Owner addition: the button is soft green (`.btn.contact`: `--success-soft` background, `--success` text and icon, hover brightens like the red soft button); `MessageEntry` is used on the course page too, so those match; no other button changed. Named exception added to DESIGN.md (buttons). Files: `ProviderView.vue`, `MessageEntry.vue`, `main.css`, `DESIGN.md`, `searchViews.test.ts`.

## W32. Public kurum page: the Kurslar list as wide as the Konumlar card
- **Talep:** (added later; screenshot `images/179.png`) the course cards run the full width to the map's right edge, the Konumlar card ends in the main column left of the map. "Kurslar" should have the same width as "Konumlar".
- **Where:** `/providers/:id`; `src/views/search/ProviderView.vue` (`.layout`, `.main`, `.courses`).
- **What to change:** On wide screens the Kurslar section uses the main column (same left and right edges as the Konumlar card); narrow screens stay full width.
- **API change:** none
- **State:** ✅ Done: the Kurslar section moved into the grid's main column (`.layout .main`, after Konumlar), so it has the same left and right edges as the Konumlar card on wide screens; narrow screens are one full-width column in the same order as before (contact, about…, courses). File: `ProviderView.vue`, test in `searchViews.test.ts`.

## W33. Course page: Başvur, Kaydet and Mesaj gönder not the same height
- **Talep:** (added later; screenshot `images/180.png`) Başvur (filled) is taller than Kaydet (soft, heart) and Mesaj gönder (soft).
- **Where:** `/courses/:id`; `src/views/search/CourseView.vue` (`.actions`), `SaveButton.vue`, `MessageEntry.vue` (both `.small`).
- **What to change:** All three the normal button height (`--target`), vertically aligned, same radius. Mesaj gönder is the soft green contact button here too (W31).
- **API change:** none
- **State:** ✅ Done: (1) the soft contact button was `.small` next to the normal Başvur; `.actions :deep(.btn.small)` gives it the normal height (`--target`). (2) The course name and the actions share one `.title-row`: name left, "Başvur" and "Mesaj gönder" (same height, soft green) at the right end, Şikayet et after them; on narrow screens they wrap under the name aligned with the text start. (3) Owner change: "Kaydet" is now only the heart icon (the existing `compact` SaveButton, no background/border, filled when saved, aria-pressed, the word Kaydet/Kaydedildi + course name kept for screen readers, `--target`-based round hit area), placed right after the name inside `.name`, also on narrow screens. Files: `CourseView.vue`, `searchViews.test.ts`.

## W34. Transit stop icons, and "Yakındaki toplu taşıma" under the map
- **Talep:** (added later) icons for the stop types in "Yakındaki toplu taşıma" (public course and kurum pages, and the panel's stop list), approved by the owner as drawn; and the section goes directly under the map.
- **Where:** `src/components/ui/AppIcon.vue`; the public stops list (`src/components/search/`, `ProviderView.vue`, `CourseView.vue`); `src/components/panel/TransitStopsEditor.vue`.
- **What to change:** Six icons (metro, tram, bus, train, ferry, other) in the AppIcon set (24 box, stroke currentColor, 1.75, round). In each stop row the icon (20px, with the mode name as its label) replaces the bold mode word, then the name, the distance right-aligned in the secondary colour. The section sits right under the map in the same column (map first), full width on narrow screens straight after the map; the old placement is removed.
- **API change:** none
- **State:** ✅ Done, both parts: (1) six transit icons (metro, tram, bus, train, ferry, other) added to `AppIcon` exactly as drawn (circles and rects are built from small helpers, all paths 24 box, currentColor, 1.75 stroke); `transitIcon(mode)` maps METRO/TRAM/BUS/TRAIN/FERRY/OTHER (unknown = other). In every stop row the bold mode word is replaced by the icon (the normal `--icon` size, 18.75px at the 15px base, with the mode word as its label for screen readers), then the name, the distance right-aligned in the secondary colour, lines and wheelchair on a small line under it. Public course page and the panel's `TransitStopsEditor` (saved and suggested stops). The kurum page does not show stops today. (2) Owner decision: "Yakındaki toplu taşıma" moved out of the Yer section to directly under the map in the side column (map first, then the stops with their heading; on narrow screens straight after the map); old placement removed. Files: `AppIcon.vue`, `transitIcon.ts`, `CourseView.vue`, `TransitStopsEditor.vue`, `ui.test.ts`, `searchViews.test.ts`.

## W35. Course page: "Dönem" shows the form's example text
- **Talep:** (added later) the public course page shows "Sezonluk (örneğin yaz)": the helper example leaks to visitors.
- **Where:** `src/views/search/CourseView.vue` line ~99; `t.courses.periods`.
- **What to change:** Separate display labels (`t.courses.periodShort`: Tüm yıl, Sezonluk, Belirli süreli; EN All year, Seasonal, Fixed duration) used wherever a period is shown; the long labels with examples stay only in the course form where the kurum chooses.
- **API change:** none
- **State:** ✅ Done: new `t.courses.periodShort` (Tüm yıl, Sezonluk, Belirli süreli; EN All year, Seasonal, Fixed duration) used on the public course page, the search filter's period chips and active-filter tags, and the admin course facts; the long labels with examples stay only in the kurum's course form (`CourseScheduleTab.vue`). Files: `tr.ts`, `en.ts`, `CourseView.vue`, `ActiveFilters.vue`, `SearchFilterPanel.vue`, `courseFacts.ts`, `searchViews.test.ts`.

---

## Order of work

Items that touch the same files, to do together:

1. **Shared pager `src/components/ui/PagerNav.vue`:** W11, W9 (local mode, same look), W12 (same search page).
2. **Header, footer and auth layouts** (`SiteHeader.vue`, `LanguageSwitch.vue`, `PublicLayout.vue`, `AuthLayout.vue`): W2, W3, W1.
3. **`ProviderInfoView.vue` (/panel/provider) and its i18n:** W4 (WorkingHoursPicker), W5, W6 (with `ImageUpload.vue`), W7.
4. **Locations page** (`MapPicker.vue`, `TransitStopsEditor.vue`): W8, W9, W10.
5. **Panel menu and Üyelik** (`PanelLayout.vue`, `MembershipView.vue`, `main.css` table rules): W13, W14, W15.
6. **Course Yoklama tab** (`CourseAttendanceTab.vue`): W16, W17, W18 (plus the shared "label above field, button at the bottom" rule, same as W25).
7. **Course Aidat tab** (`DuesReminder.vue`, `CourseDuesTab.vue`, new switch component): W19, W20.
8. **Course Kurs alanı tab** (`CourseSpaceTab.vue`): W21, W22 (one layout change, do together).
9. **Öğrenciler page** (`StudentsView.vue`, `tr.ts`/`en.ts` exportAll): W23, W24.
10. **Aidat page** (`DuesView.vue`): W25, W26, W27; do W23 and W27 with the same select styling.
11. **Malzeme page** (`EquipmentView.vue`): W28.
12. **Chat** (`ConversationList.vue`, `MessageComposer.vue`): W29, W30.

Small, safe first: W4, W6, W8, W10, W14, W24, W29.

## Needs an owner decision

- **W7** (key people names public): the API says key people are never public today. Show names on the public provider page (API change) or not? Blocks the text change.
- **W11** (pager everywhere or only on the search page): recommended everywhere.
- **W12** (which "Temizle" stays).
- **W3** (language switch in the footer: do panel and auth pages get a footer too?).
- **W5** (labels "Minimum yaş / Maksimum yaş", and whether the course form and the search filter follow).
- **W27** (select instead of chips, same for W23: drop the counts?).
- **W1** (the new top on the login page only, or on every `AuthLayout` page?).
- **W2** (confirm "Hesap and the bell" is the pair to swap).
- **W16** (where exactly "Yoklama al" goes) and **W19** (save on toggle, or wait for "Kaydet").
- **W30** (keep the keyboard focus outline on the send button?).

## Browser check (2026-12-13)

Checked in the browser, signed in as the kurum1 demo account, wide and narrow, dark and light. Four things were still off and are now fixed:

- **W5:** the age dash sat on the label line, 27 px above the inputs. It now has `margin-top: calc(1lh + var(--s1))` in `src/styles/main.css`, so it centres on the inputs.
- **W18:** "Filtrele" sat 14 px below the date box. DateRangeField's root has the class `range`, so the page's own `.range` margin also landed on it. The form class is now `att-range` (`CourseAttendanceTab.vue` and its test).
- **W25:** on the Aidat page the date box sat 22 px above "Kurs" and "Göster" for the same reason. The class is now `dues-range` (`DuesView.vue`).
- **W30:** the send icon sat 3 px low. The textarea was inline, which made its wrapper taller. It is now `display: block` (`MessageComposer.vue`).

Not seen with real data: W21/W22 cards (the demo course has no announcements or events) and W34 stop icons (no demo course has saved stops). Their unit tests cover them.

## For the general web review (owner notes)

- **Course space header (veli, MyCourseSpaceView):** "Mesaj gönder" and "Kurstan ayrıl" are not aligned (owner, 2026-12-18). **Fixed in #65** (a scoped .contact rule pushed the button down).

- **Home page (owner, 2026-12-18):** needs a real landing design that explains the app with good visuals (what Kursbul does for veli and for kurum), not just the title and one button.

## Ideas (not planned yet)

- **Guided finder (owner, 2026-12-18):** a short guided finder instead of a page full of filters. A few questions (for whom, age, interest, area) lead to a short list of matching courses. Keep as an idea; not scheduled.
