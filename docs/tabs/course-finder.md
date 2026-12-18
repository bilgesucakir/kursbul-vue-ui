# Tab: Kurs bulmama yardım et (guided course finder)

**Used by:** the public site: a button on the home page and under the search bar of Kurs ara ([course-search.md](course-search.md)). Built 2026-12-18.

A dialog (native `<dialog>`, full-screen on phones, Esc closes) that asks a few questions, one per step, and lists the best matches. Every question has "Fark etmez"; "Geri" goes back one step (out of the branch list first); a progress count ("2 / 5") and a thin bar show where the person is. Short polite copy in `i18n/*.ts` under `finder`.

| Step | Question | Search filter |
|---|---|---|
| 1 | Kursu kim için arıyorsunuz? (Kendim için / Çocuğum için) | none; decides how the age is asked (and checked) |
| 2 | Yaş: taps 3 to 17 for a child, a number box 18 to 99 for an adult | `age` |
| 3 | Hangi alanda? Spor, Sanat, Müzik, El işi ve hobi, Eğitim; then optionally a branch (featured first, "Daha fazla") | `types`, `branchIds` |
| 4 | Nerede? "Konumumu kullan" or il (and ilçe) | `lat` + `lng` (rounded to about 1 km), or `cityId` + `districtId` |
| 5 | Nasıl bir ders? Grup / Birebir | `lessonFormat` |

Days and times are not asked: the quick path stays at five questions (the filter panel of Kurs ara has them).

**Result step:** `GET /courses/search` with the filters and `size=5`; `CourseRow` rows (no heart), "N kurs bulundu", **Tüm sonuçları gör** (opens `/courses` with the same filters in the address and closes the dialog), **Baştan başla**. No result: "Bu cevaplarla kurs bulamadık." with chips that remove one answer (Dalı / Ders türünü / Konumu / Yaşı kaldır) and search again. An error has "Tekrar dene".

**Code:** `src/components/search/CourseFinder.vue` (button and dialog), `src/search/finder.ts` (steps, age rules, the filters of the answers, widening; no Vue), tests `finder.test.ts` and `CourseFinder.test.ts`. The place and type helpers are the ones of the search page (`withCity`, `withPoint`, `withTypesAndBranches`...). Pattern in [DESIGN.md](../../DESIGN.md) section 10.

**Not done:** days / time, price and free-trial questions; remembering the answers after a reload; the location button of Kurs ara still has its own copy of the browser-position code.
