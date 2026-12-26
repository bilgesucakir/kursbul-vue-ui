# Kursbul web UI review (2026-12-18)

Checked: DESIGN.md, tokens.css, main.css, the public views, panel layout and views, and the live pages /courses and the Kız Voleybol Okulu page in the dark theme. Panel pages were judged from code only (no sign-in). Not checked: light theme, English copy, admin panel, messages, account pages, and screen-reader behaviour.

## What the three mockups change (open them at http://localhost:5173/design-proposals/<file> while the dev server runs, or straight from disk)

| File | Today | Proposal |
|---|---|---|
| `course-detail.html` | Nine boxes of the same weight stacked in one column. Price, days and place are below the first screen. Contact and map sit in a side column far from the Başvur button. | A **decision card** first (price, days, place, age, Başvur, Mesaj gönder, save, report, contact) and sticky on wide screens. The description sits on the page, not in a box. Program + price + equipment become one surface with quiet sub-headings. The 10 facts become a compact grid. Access and health sit side by side under "Gelmeden önce bilmeniz gerekenler". On phones the price and Başvur live in a bottom bar. |
| `search.html` | A 20rem card of open filter groups (73 branches in one chip list). Results are rows with small 13px facts and a small price. | Filters without a box: each group is a closed line showing its current choice ("Kurs türü  Spor, Müzik"). Removable chips of the active filters above the results. Larger result rows: name, then where / who / when on one line, price in its own right-hand column, whole row is the link. Same filter sheet on phones with "Sonuçları göster (n)". |
| `panel.html` (Öğrenciler) | A 5-column search form (4 fields + button), then a table that scrolls sideways on phones. "Ara" is a secondary button although DESIGN.md calls it the filled primary. | One search field, Durum as the switch with counts (Tümü 128 / Aktif 112 / Pasif 16), the other two filters behind "Daha fazla filtre". A one-line summary under the title. Initial circles in front of names. On phones each row becomes a small card (no sideways scrolling). |

Why Öğrenciler: it is the page the owner's team will have open all day, it has every panel part at once (header actions, notice, filters, table, status pills, pager, phone fallback), and it is the worst on phones today.

All three mockups use the **same tokens as today** (same blue, same Grafit greys, same radii, same spacing steps), with three deliberate differences: small text 14.5px instead of 13.1px, one button height of 40px (44px on touch) instead of 32px, and 36px chips.

---

## (a) Big direction changes

1. **Make the main text bigger for older eyes, without changing the base.** `--fs-small` is 0.875rem of 15px = 13.1px, and it is used for buttons (`main.css:159`), result facts (`CourseRow.vue` `.facts`), table headers (`main.css:241`), pills (`main.css:228`), the footer and all hints. That is the text people with weaker eyes read most. Proposal: `--fs-small: 0.9667rem` (14.5px), button text 1rem, nothing below 14px anywhere. The owner's 15px base stays. The measured result on /courses today: button text 13.1px, facts 13.1px, sort/segmented controls 30-33px high.
2. **Buttons: 40px, not 32px.** `--chip-h` (32px) is the button height (`main.css:156`), and the heart/touch targets follow `--target`. DESIGN.md (4) says 44px on touch, but `--chip-h` only becomes 36px on touch, so every button is below the rule on a phone. Proposal: add `--btn-h` (40px, 44px on `pointer: coarse`), keep chips at 32/36px. One size, so the "same button looks the same everywhere" rule gets easier, not harder.
3. **Course detail: lead with the decision, not with nine equal boxes.** See the mockup. A parent needs price, days, place, age and the apply button in one place, above the fold, on a phone too. Everything else is reference reading.
4. **Search: quieter filters and bigger, calmer results.** The filter card shows everything open at once, which is tiring and long (the live page is two screens tall before the first result list ends). Closed groups that show their current value ("Fark etmez", "Spor") let people see what is set without opening anything. Keep the left column from 960px as today.
5. **Panel list pages: a phone layout that does not scroll sideways.** `StudentsView.vue:255-256` forces `white-space: nowrap` on six columns; on a phone the table scrolls inside `.table-frame`. The same pattern (table first, card list on narrow screens) should be used for Aidat, Ekip and the course tabs. The mockup shows the pattern.
6. **Stop each page owning its own copy of the same parts.** `.block` / `.box` / `.fact` / `.facts` are written again in `CourseView.vue:410-426`, `ProviderView.vue:232-240`, `ApplicationAnswers.vue:71`, `ApplicationOutcome.vue:52`. Make them one shared component (`InfoSection`, `FactList`) in `src/components/ui/`. This is the root cause of most of section (b).

## (b) Consistency problems

### Spacing and rhythm

- The three rhythm tokens (`--gap-section`, `--gap-block`, `--gap-head`) are used in only 7 files (`PageHeader`, `ExportForm`, `PagerNav`, `DuesView`, `MembershipView`, `StudentsView`, `TeamView`). Every other page writes its own `margin-bottom`. Examples: `CourseView.vue:392` (`.head` is `--s5`), `:410` (`.block` is `--s4` between sections, where the panel rule says `--s6`), `OverviewView.vue:121` (`--s6` hard-chosen), `CoursesView.vue:359` (`--s6`), `ProviderView.vue:224,232`. Result: a public section gap of 14px vs a panel section gap of 30px. Rule: replace every page-level `margin-bottom: var(--s*)` between sections with the three tokens.
- Most view files have raw margins using `--s3` to `--s7` for section spacing (script count: `CourseDuesTab.vue` 9, `CourseView.vue` 9, `StudentView.vue` 6, `CourseInfoTab.vue` 7, `CourseScheduleTab.vue` 7, `CourseSpaceTab.vue` 7).
- Panel content padding `--s5` / `--s7` (`PanelLayout.vue` `.content`) vs public `main` padding; the page title sits at different heights on public and panel pages (header gap differs).

### Buttons

- `.btn.big` in `CoursesView.vue:363` changes the padding of Ara (`--s5` side padding). DESIGN.md (5) says a page never overrides a button's padding. Also `CoursesView.vue:373` (`.locate .btn`) and `LegalView.vue:70`.
- `.btn.small` still exists as an alias (`main.css:199`) and is used on the Students page next to a plain `.btn` (`StudentsView.vue:161` and `:207`). Remove the alias and its uses so there is one class.
- `StudentsView.vue:199`: the search button "Ara" is `.btn.secondary`. DESIGN.md (5) says Ara is the filled primary. On the Courses page it is filled (`CoursesView.vue:263`). Pick one (the mockup uses no Ara button on the panel; typing filters on Enter).
- `main.css:183`: `.btn.danger.strong` uses `color: var(--bg)`. The token for text on a filled colour is `--on-primary`; `--bg` happens to work in dark and light only because they are near the same value. Use `--on-primary`.
- `main.css:175-182`: `.btn.contact`, `.btn.go`, `.btn.danger` all brighten on hover with `filter: brightness(1.15)` instead of a hover token, so hover looks different from `.secondary` (which uses a token). Add `--success-soft-hover` / `--error-soft-hover` tokens.
- `main.css:186-194`: the Apple button is the only button with a hard-coded hex and a border (`#dadce0`, `#fff`, `#1f1f1f`, `4px`). That is allowed (Apple's own look), but it is not honest about the dark site: a bright white button on near-black is the loudest thing on the sign-in page. Consider Apple's black variant with a thin white outline (also permitted).

### Widths and breakpoints

- Breakpoints are written eight different ways: 479, 599, 699, 799, 899, 900, 959, 960 px and `36rem`. See `RegisterView.vue:140`, `CourseDuesRecordTab.vue:267`, `EquipmentView.vue:210`, `ApplicationView.vue:342`, `PanelLayout.vue:209`, `CourseView.vue:404`, `SearchFilterPanel.vue:318`, `CoursesView.vue:385`, `BarList.vue:37`. CSS custom properties cannot be used in `@media`, so write down three (600, 900, 960) in DESIGN.md and stick to them. Note `SearchFilterPanel.vue:55` repeats 959px in JavaScript, which will drift.
- Hard-coded widths that should be tokens: side column `20rem` in `CourseView.vue:405` and `ProviderView.vue:251` (`--w-filters` is also 20rem, but they are different things; add `--w-aside`), the facts label column `10rem` (`CourseView.vue:424`, `ProviderView.vue:238`), `7rem` (`CourseView.vue:430`, `ProviderView.vue:246`), `40rem` (`StatsView.vue:308`, `BarChart.vue:135`), `12rem` (`StudentsView.vue:256`), `16rem` (`PinMap.vue:322`).
- `StatsView.vue:308` caps its table at 40rem while DESIGN.md (4) says panel content is as wide as the panel column and a page never caps its tables.
- DESIGN.md says the panel content is "at most 1080px" and `--w-panel` is defined (`tokens.css`) but `PanelLayout.vue` does not use it (grid is `--w-menu` + `1fr` in a `--w-site` frame). Either use it or delete the token and the sentence.

### Type scale

- `--fs-tag: 0.65rem` (9.75px, `tokens.css`, used in `SiteHeader.vue:174` for "Kurumlar / için"). Too small to read. Raise to at least `--fs-small`, or drop the tag and use a pill.
- Raw sizes instead of tokens: `LanguageSwitch.vue:32` (0.8rem), `LegalText.vue:78` (0.95rem), `PanelLayout.vue:205` and `ConversationList.vue:100` (0.75rem, and a duplicate `.count` badge written twice), `DuesView.vue:368` and `EquipmentItemView.vue:365` (1.5rem for a big number; use `--fs-title`), `main.css:271` (`1.4rem` code input), `PinMap.vue:313`, `main.css:137` (`font-weight: 600` where `--fw-label` exists), `main.css:161` and `:209` (`650`, `550`: two weights not in the token list). `.sub { font-size: 1rem }` is repeated six times in the admin forms (`AccountEditForm.vue:118`, `AdminTransitStops.vue:146`, `LocationEditForm.vue:130`, `ProviderEditForm.vue:197`, `AdminCourseView.vue:270`, `AdminReportView.vue:315`); use `h3`.
- `.brand` is `font-weight: 800; font-size: 1.5rem` (`main.css:37`) with its own letter-spacing; this is fine, but 800 and 750 and 700 are three heavy weights for titles. Pick one for titles (`--fw-title`) and stop using 800/750 separately.

### Lines and dividers (the "no borders" rule)

DESIGN.md (4, 5) says no dividers, no row lines. The code still has some:
- `main.css:237-246`: tables draw a `1px` line under the header and under every row (`--line`). The comment says "a thin divider" but DESIGN.md (5, Tables) says no row lines. Pick one. This review recommends removing the lines (the mockup does) and keeping the hover row.
- `CourseAttendanceTab.vue:259` and `CourseDuesTab.vue:448`: `li + li { border-top: 1px solid var(--line) }`.
- `PublicLayout.vue:50`: a 1px line above the footer; DESIGN.md (4) lists it as the one exception. Space and a `--surface` footer would do.
- `LocationForm.vue:268`: `outline: 1px solid var(--error)` (invalid state, allowed, but use `border` like the fields do).

### Docs vs code vs memory

- DESIGN.md says corners are 7px at line 46 but 8px at line 53; `tokens.css` has `--radius: 7px`. Choose one number and fix the text.
- `DESIGN.md:3` still says "Grafit + Figtree" with base 15px (`DESIGN.md:39`) but the owner's notes and the user memory say 16px. The code is 15px. Update the memory note or the code, not both.
- `DESIGN.md:16` says dark follows the device setting (`tokens.css` uses `prefers-color-scheme`); the owner wants a dark site. If the owner's own phone/PC is light-mode in the daytime they get the light theme. Consider a theme switch in the Hesap menu defaulting to dark (not the device).
- Duplicate hover feel: rows hover to `--sunk` on a `--surface` card (`CourseRow.vue` `.row:hover`) but on Genel bakış rows hover to `--field` (`OverviewView.vue:125`). Same thing, two colours.

## (c) Small fixes

Copy (Turkish, polite "siz"):
- `tr.ts:3230` "Kurum ile iletişime geçiniz." is the stiff `-iniz` command and not siz-polite sentence style. Suggest: "Kurumla iletişime geçin." (matches the buttons' short commands).
- `tr.ts:1898`: "Yalnızca kadınlar" / "Yalnızca erkekler" on a course for 10-14 year-old girls reads wrong ("kadın" for children). Use "Yalnızca kızlar" / "Yalnızca erkekler" (or "Kız çocukları" / "Erkek çocukları" when the age is under 18). The mockup shows "Yalnızca kızlar".
- Course detail "Kurumun iletişim bilgileri" is good; "Bilgiler" as a heading says nothing; "Kurs bilgileri" would.
- Heading "Kurum:" read by screen readers as "Kurum: Demo · Kadıköy Voleybol Kulübü" is fine, but the visible text starts with "Demo ·" which looks like a leftover from the demo data (data, not design).
- The English side must never say "Kurum": not checked in this pass.

Look and feel:
- `CoursesView.vue:381`: `.sort` is `calc(var(--target) - var(--s2))` (33px), the segmented control is 30px, Ara is 40px: three heights in one row. Make all of them `--btn-h`.
- `main.css:217`: `.seg` radius is `9px` and its buttons `6px`; neither is a token. Use `--radius-card` outer and `--radius` inner minus padding.
- `main.css:205-206`: chips use `gap: 6px` and `padding: 5px 12px`; tokens are 7/11/14. Same in `.pill` (`3px 10px`, `main.css:227`) and the table (`10px 14px 8px`, `main.css:242`; `12px 14px`, `:244`).
- `main.css:145`, `ChoiceGroup.vue:60`: checkbox `margin-top: 3px` hand-aligned; use `align-items: baseline` or a line-height-based offset.
- `main.css:123`: checkboxes are 18px; on touch the clickable area is only the 18px box unless the label is wrapped. Check `.check` rows have the whole row clickable and 44px tall on touch (`ConsentBox.vue` uses a hard-coded `18px` at `:43,45`).
- `PanelLayout.vue:183`: `margin: 2px 0 0` (hard-coded). `main.css:211` hover for a pressed chip uses `--field-hover` text colour, so a pressed chip does not change on hover while unpressed ones do (fine) but `:hover` on a pressed chip should be `--primary-hover`.
- `.count` badge exists twice with different rules (`PanelLayout.vue:205`, `ConversationList.vue:100`): make one `.badge` class in `main.css`.
- Course detail: the heart is only a bare icon next to the title; on a phone the name wraps and the heart drops to a lonely second line. The mockup moves it into the action row with a visible label for screen readers.
- Course detail: the empty "Yok" answers in Erişilebilirlik are shown as five bold "Yok"s. When all answers are "Yok", say one sentence instead ("Bu kursta erişilebilirlik olanağı bildirilmemiş."); list items only when some are "Var". (Data question for the owner: "Yok" may mean "not answered".)
- Focus ring: `:focus-visible` is 2px blue with 2px offset (`main.css:32`), good. Check that `.menu :deep(a:focus-visible)` offset `-3px` (`PanelLayout.vue`) is not clipped by the scrolling row on phones (it is handled), and that map controls in `VenueMap` have a visible ring (not verified).
- `main.css:2` comment says "the one line is the thin divider in tables" while `DESIGN.md` says there are none: fix the comment together with the table decision.

## Order I would do it in

1. Tokens: `--fs-small`, `--btn-h`, `--w-aside`, hover tokens for soft colours; delete `.btn.small`, `.btn.big`.
2. Shared `InfoSection` / `FactList`; move CourseView, ProviderView, application views onto them.
3. Replace page margins with the three rhythm tokens, page by page.
4. Course detail, then search, then the panel list pattern (Öğrenciler first, then Aidat, Ekip).
5. One breakpoint list in DESIGN.md and a find-and-replace.
