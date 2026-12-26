# Design 3.0 guide (proposal; palette "Arena")

Design 3.0 is the redesign after v2 (Grafit). The owner picked palette **Arena** on 2026-12-18. It's based on the "Electric Arena Rush" sports palette, with the overall look taken from a sport site template. This file guides the next mockups and the redesign. **State 2026-12-26:** it is live on the web (since 2026-12-20) and in the Android app. This file keeps the first decisions; the current rules are in [DESIGN.md](../DESIGN.md) and `src/styles/tokens.css`, and where they differ, those win.

Mockups: [search-arena.html](search-arena.html) (search page), [apply-steps.html](apply-steps.html) (step-by-step apply), [search-sport.html](search-sport.html) (palette A/B/C comparison).

## Colours

| Role | Light | Dark | Use |
|---|---|---|---|
| Band (navy) | `#002A5E` | `#002A5E` | head band, "Başla" button on the finder card, dark sections |
| Action blue | `#0067E6` (hover `#0056C2`) | same | buttons, current page, selected chips |
| Link blue | `#0060D6` | `#5AA6FF` | text links |
| Page | `#EEF2F7` | `#07111F` | page background |
| Surface | `#FFFFFF` | `#0F1C30` | cards |
| Field | `#E6EBF2` | `#1A2A42` | inputs, chips, row hover |
| Ink / muted / faint | `#0D1726` / `#46536A` / `#66728A` | `#EEF3FA` / `#A9B6C8` / `#8494AA` | text |

Course types use the full colour as a fill, always with dark text `#001A3D` on it (never white):

| Type | Fill |
|---|---|
| Spor | green `#2EE88F` |
| Sanat | coral `#FF5A5A` |
| Müzik | yellow `#FFDD00` |
| El sanatları | orange `#FF9F1C` |
| Eğitim | sky `#5AB8FF` |

- Heart when saved: coral. "Ücretsiz": a green pill.
- The finder card is yellow.
- The five type colours together make the stripe under the band. That's the only decorative use.

## Type and shapes

- Figtree. Headings use weight 800–900 with tight letter spacing; body text 400–500.
- Buttons are pills. A filled action-blue pill pairs with a white pill on dark backgrounds.
- Cards have 16px corners and no borders or dividers.
- A section heading has a short type-coloured bar to its left.

## Owner decisions on the search mockup (2026-12-18)

- The course finder appears only once, as the yellow card. There is no second "Kurs bulmama yardım et" button in the band.
- Liste / Harita is a switch at the top of the results, next to the sort, not a bar under the list.
- The wordmark is bigger: 2.2rem (33px) on desktop, 1.9rem on phones. It is white "kurs" + blue "bul" (`#5AB8FF` on the navy band).

## Patterns taken from the sport template

| Sport template | Kursbul |
|---|---|
| Hero with a coloured corner frame and two pill buttons | Search band: headline, search field, "Ara" + "Kurs bulmama yardım et" |
| Next match band (two badges, VS, date, place) | "Sıradaki dersiniz" for signed-in users; "Bu hafta başlayanlar" for guests |
| Fixtures and latest results | Başvurularım: latest application big, the rest with status pills |
| League table | Kurum paneli: courses ranked by views or applications |
| Schedule table | Course page weekly schedule |
| Players | Öne çıkan kurumlar / eğitmenler |
| Top scorers (photo, name, big number) | Popüler branşlar (icon, name, "14 kurs") |
| Featured video | First course photo, large |
| Latest news cards | Duyurular / etkinlikler |
| Black full-width "View all" bar | "Tümünü gör" bars |

**Not taken from the template:**
- Stock stadium photos: we use our own course photos and kurum logos.
- The red-on-dark look.
- The animated loading screen.

## Logo (direction chosen, 2026-12-18)

For now the site uses the plain **two-colour wordmark** (white or navy "kurs" + blue "bul", no drawings). The owner will sketch logo E in Canva and send it; it gets drawn cleanly after that. The owner chose **E · Hareket** as the direction. The drawing is in [logo-e.html](logo-e.html); the earlier rounds are [logos.html](logos.html) and [logos-2.html](logos-2.html).

- The wordmark is white "kurs" and blue "bul" (`#5AB8FF` on the navy band). On white it is navy and action blue.
- Two comet trails, each thick at the object and thin at the far end:
  - A green trail with an open book at its thick end, flying in from the top left. The trail ends in a point beside the "k" at x-height.
  - A coral trail starting thin just right of the foot of the "l", then curving down and back to a basketball (orange, with ink lines).
- There's also a one-colour version (white trails) for single-colour use, and an app icon ("kb" with small trails, a book and a ball).
- Not final art yet. Once approved it needs a clean redraw as an SVG with outlined letters.
- Tried and rejected by the owner (2026-12-18): the letters as objects (book as the legs of the k, ball as the bowl of the b, [logo-letters.html](logo-letters.html)). Keep the plain Figtree letters with the book and ball beside them, as in E.

## Slogan prototypes (not final)

- "Hazır, kursbul, başla" (a play on "Hazır, ol, başla"). The owner, 2026-12-18: keep as a prototype.

## Custom loading (to do)

The owner asked on 2026-12-18 for a custom loading indicator built from course shapes: a football, a book, a guitar, and so on.

- One shape per course type, drawn as simple one-colour line icons in the type colour:
  - Spor: football.
  - Sanat: paintbrush or palette.
  - Müzik: guitar.
  - El sanatları: scissors or yarn.
  - Eğitim: book.
- The shapes take turns. For example, the football bounces, then becomes a book, then a guitar.
- It goes in the place that is loading (the result list, a card, a button), never as a full-screen splash that hides the page.
- Accessibility:
  - `role="status"` with a text such as "Yükleniyor".
  - With reduced motion, the shapes don't move and simply change in place.
- It's the same set on web, Android and iOS.
- Not built yet: mock it up first.

## Copy rules

- Cinsiyet is always **Kadın / Erkek** (never Kız / Erkek).
- Turkish copy uses "siz". Buttons stay short commands.
- No emoji, no all-caps labels, no number badges for decoration.
