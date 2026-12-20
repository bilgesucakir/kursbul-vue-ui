# Tab: Kurs bulmama yardım et (guided course finder)

**Used by:** the public site: a button on the home page and under the search bar of Kurs ara ([course-search.md](course-search.md)). Built 2026-12-18.

A dialog (native `<dialog>`, full-screen on phones, Esc closes) that asks a few questions, one per step, and lists the best matches. Every question has "Fark etmez"; "Geri" goes back one step (out of the branch list first); a progress count ("2 / 7") and a thin bar show where the person is. Short polite copy in `i18n/*.ts` under `finder`.

| Step | Question | Search filter |
|---|---|---|
| 1 | Kursu kim için arıyorsunuz? (Kendim için / Çocuğum için) | none; decides how the age is asked (and checked) |
| 2 | Yaş: taps 3 to 17 for a child, a number box 18 to 99 for an adult | `age` |
| 3 | Hangi alanda? Spor, Sanat, Müzik, El işi ve hobi, Eğitim; then optionally branches: chips that switch on and off (several can be picked, chosen ones blue with a check, "Hepsi" clears them; featured first, "Daha fazla"), then "Devam". Another type clears them | `types`, `branchIds` (all picked) |
| 4 | Nerede? "Konumumu kullan" or il (and ilçe) | `lat` + `lng` (rounded to about 1 km), or `cityId` + `districtId` |
| 5 | Hangi günler size uyar? Chips Pzt … Paz (several), shortcuts "Hafta içi" (1 to 5) / "Hafta sonu" (6, 7); "Devam" needs a day, "Fark etmez" skips | `days` (1 = Monday … 7 = Sunday) |
| 6 | Nasıl bir ders? Grup / Birebir | `lessonFormat` |
| 7 | Aylık ne kadar ayırabilirsiniz? One choice: Ücretsiz / En çok 500 TL / 1.000 TL / 2.000 TL (tap again to undo), plus the toggle chip "Ücretsiz deneme dersi olsun"; "Devam" or "Fark etmez" | Ücretsiz: `free=true`; amounts: `maxPrice` (the search compares the **monthly** price, like the filter panel); trial: `freeTrial=true` |

Times of day are not asked (the filter panel of Kurs ara has them).

**The yellow card (Design 3.0, Kurs ara):** title, one line asking the person to answer a few short questions, "Yaklaşık 1 dakika. İstediğiniz soruyu geçebilirsiniz.", the seven-arrow strip and the navy **Başla** button. The dialog is 46rem wide on desktop (`--d3-w-finder`) so the seven step names (Kim için, Yaş, İlgi alanı, Yer, Günler, Biçim, Bütçe) show in full; the chevrons size to their text, the current one a little larger. Phones show only the current step's name.

**Result step:** `GET /courses/search` with the filters and `size=5`; `CourseRow` rows (no heart), "N kurs bulundu", **Tüm sonuçları gör** (opens `/courses` with the same filters in the address and closes the dialog), **Baştan başla**. No result: "Bu cevaplarla kurs bulamadık." with chips that remove one answer (Dalları / Günleri / Bütçeyi / Deneme dersini / Ders türünü / Konumu / Yaşı kaldır) and search again. An error has "Tekrar dene".

**Code:** `src/components/search/CourseFinder.vue` (button and dialog), `src/search/finder.ts` (steps, age rules, the filters of the answers, widening; no Vue), tests `finder.test.ts` and `CourseFinder.test.ts`. The place and type helpers are the ones of the search page (`withCity`, `withPoint`, `withTypesAndBranches`...). Pattern in [DESIGN.md](../../DESIGN.md) section 10.

**Not done:** time of day; remembering the answers after a reload; the location button of Kurs ara still has its own copy of the browser-position code.
