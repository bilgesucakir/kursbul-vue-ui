# Page: Malzeme (equipment; a panel menu page)

**Used by:** [provider side](../sides/provider.md) only. **UI 12d** of club management (API doc 34, plan in doc 29 sections 6 and 8). The panel menu item **Malzeme**, after Aidat. The student page also has a Malzeme section (section 8). Built and browser-checked 2026-12-08 (see STATUS.md for what the check covered).

API (docs in the API repo): doc 34 (equipment, loans, the Excel upload), doc 27 (entitlement `EQUIPMENT`), doc 24 (Excel exports, KVKK flag), doc 29 sections 6 and 8 (screens and wording).

**Kursbul keeps counts, not single pieces.** A malzeme (item type) has a name and three numbers: **Toplam** (all the kurum owns), **Öğrencilerde** (out with students) and **Depoda** (Toplam minus Öğrencilerde). A loan says "this student has this many of this item since this day". Nothing is tracked per piece, nothing is charged, no reminders are sent.

Routes (all `meta.panel`; `new`, `import` and `overdue` are declared before `:itemId`):

| Route | What |
|---|---|
| `/panel/equipment` | two tabs, **Malzemeler** (search, sort, the numbers, row actions, the overdue link; `?q=&sort=&page=`) and **Verilenler** (section 2a); Excel at the bottom of both |
| `/panel/equipment/new` | Malzeme ekle |
| `/panel/equipment/import` | Excel'den yükle (check, preview, confirm) |
| `/panel/equipment/overdue` | Geciken iadeler; `?page=` |
| `/panel/equipment/:itemId` | one item: numbers, edit, open loans, history (`?page=`), delete |
| `/panel/equipment/:itemId/increase` | Adet artır; `?quantity=&note=&from=` |
| `/panel/equipment/:itemId/adjust` | Sayımı düzelt |
| `/panel/equipment/:itemId/give` | Ver; `?studentId=` puts one student in the list |
| `/panel/equipment/:itemId/loans/:loanId/return` | Geri al; `?from=` |

Who: owner and staff of the kurum (the API says 403 to everyone else). Code: `src/views/panel/equipment/` (`EquipmentView`, `EquipmentNewView`, `EquipmentIncreaseView`, `EquipmentAdjustView`, `EquipmentItemView`, `EquipmentGiveView`, `EquipmentReturnView`, `EquipmentOverdueView`, `EquipmentImportView`), `src/components/panel/equipment/` (`EquipmentLoansTab`, `EquipmentPlanNotice`, `ChoiceGroup`, `GiveStudents`, `ImportPreview`), `src/components/panel/student/StudentEquipment.vue`, the shared `src/components/panel/ExportForm.vue` (option `no-dates`), `src/api/equipment.ts`, and the pure helpers `src/panel/equipmentForm.ts`, `equipmentImport.ts`, `equipmentErrors.ts`, `equipmentHistory.ts`, `equipmentFlash.ts`, `useEquipmentItem.ts`.

## 1. The plan gate

Entitlement `EQUIPMENT` (Pro, also in its free month; not Starter, not even in its free month), read with `useEquipmentPlan()` (`useFeaturePlan('EQUIPMENT')` in `src/panel/studentPlan.ts`); enforcement off counts as Pro.

- **Reads stay open:** the list, one item, its loans and history, Geciken iadeler, the student section and the Excel file.
- **Without the entitlement:** a calm notice ("Malzeme takibi Profesyonel planda. ...", link to Üyelik); no Malzeme ekle, Excel'den yükle, Ver, Adet artır, Sayımı düzelt, Geri al, Kaydet or Sil. On the write screens only the notice is shown.
- A 403 `PLAN_FEATURE_NOT_INCLUDED` that still comes is said in words at the top.

## 2. The list `/panel/equipment`

- A table: **Malzeme**, **Toplam**, **Öğrencilerde**, **Depoda**, and the actions of the row. The name links to the item; the numbers are plain text (owner 2026-12-27).
- **Row actions** (each in its own place, so they line up from row to row: Geri al, Ver, Adet artır): **Ver** only while Depoda is above 0 (otherwise its place stays empty; the 0 under Depoda says why, owner 2026-12-27); **Geri al** only while Öğrencilerde is above 0 (it opens the item page at the open loans, `#open`); **Adet artır**.
- **Buttons at the top:** one primary, **Malzeme ekle**, and the secondary **Excel'den yükle**.
- **Geciken iadeler: n** line with a link, only when n is above 0 (one row is asked for from `GET /equipment/loans/overdue`, the count is `totalElements`).
- **Search** over the full width (name, `?q=`), **Sırala** at the right (ad, toplam; `?sort=`), pages (`?page=`).
- **Empty:** says that Kursbul keeps the counts for you, with **Malzeme ekle** and the link to the upload.
- **Excel'e aktar:** the shared form without dates (`no-dates`): only the KVKK tick and **İndir** (`GET /equipment/export?acknowledgeKvkk=true`).
- A message from the last write (flash, `equipmentFlash.ts`) is shown once at the top.

### 2a. Verilenler `?tab=loans` (2026-12-27)

Who holds what, over the whole kurum (`GET /providers/{id}/equipment/loans`, doc 34): Malzeme, Öğrenci, Adet ("2 (verilen 3)" after a part return), Veriliş tarihi, Beklenen iade, Durum (Öğrencide, Gecikti, Geri alındı, Verildi) and **Geri al**. Filters: Malzeme (`?item=`), Durum (`?status=`: Şu an öğrencide by default, Geciken, Geri alınan, Tümü); search by item or student name (`?q=`); Sırala by veriliş, beklenen iade, öğrenci, malzeme.

## 3. Malzeme ekle, Adet artır, Sayımı düzelt

- **Malzeme ekle:** name (up to 100), Adet (whole number, 1 to 1.000.000), optional note (up to 500). On 409 `EQUIPMENT_ALREADY_EXISTS` the screen says "Bu malzeme zaten var (Forma, 30 adet). Adedini artırmak ister misiniz?" and offers **Adet artır** with the typed quantity and note in the address; the save button becomes secondary. Changing the name clears that box. Success goes to the list with a message.
- **Adet artır:** "Forma: 30 adet. Kaç adet eklensin?", the quantity, an optional note, and "Yeni toplam: 50" while typing. It goes back to `from` (a path inside `/panel` only) or to the item, with "Forma: 30 → 50".
- **Sayımı düzelt:** first the reason as radio buttons: **Kayboldu** and **Hasarlı, kullanılamaz** (the amount is "how many fewer", the total goes down) or **Sayım düzeltmesi** (the amount is the correct total, up or down). The screen shows "Yeni toplam" and refuses in the browser a total below Öğrencilerde (the API says 409 `EQUIPMENT_BELOW_OUT`). The request carries a signed `delta` and the reason.

## 4. One item `/panel/equipment/:itemId`

- The three numbers, then buttons: **Ver** (primary), **Adet artır**, **Sayımı düzelt**.
- **Düzenle:** name and note with `version`. 409 `STALE_VERSION` loads the latest and says so (typed changes are not kept); 409 `EQUIPMENT_ALREADY_EXISTS` is said under the name.
- **Öğrencilerde olanlar** (open loans, `#open`): student (link), how many are still out, given on, expected back, **Gecikti** when late, and **Geri al**.
- **Geçmiş:** newest first, 20 a page (`?page=`), in words: "Ece Yılmaz için 2 adet verildi (geri alınacak)", "Satın alındı +20, toplam 50", "Kayboldu −1, toplam 30", with the person who recorded it in its own column (no middle dots).
- **Sil:** only for an item that was never given to a student (the API refuses it otherwise): the button is hidden while pieces are out, when the loaded history has a give-out, and after a 409; the dialog names the item ("Forma silinsin mi?"). 409 `EQUIPMENT_HAS_LOANS` is explained ("Sayımı düzelt ile toplamı 0 yapabilirsiniz ...") and the button goes away.

## 5. Ver `/panel/equipment/:itemId/give`

- Shows **Depoda: n**. With none in storage there is no form, only the way to Adet artır.
- **Geri alınacak** or **Geri alınmayacak** (loan or gift) as radio buttons with **no default**; it must be chosen. A gift hides the expected day and does not send it.
- **Kime:** chosen students (search by name; each is added once, quantity 1, **Çıkar** removes the row; up to 200) or a whole course (a select of the kurum's courses and one quantity per student).
- Given-on day (default today on the Turkish clock, not in the future), expected-back day (loans only), note.
- "Toplam n adet verilecek. Depoda: m." is shown live; a sum above Depoda is refused in the browser. 409 `EQUIPMENT_NOT_AVAILABLE` says "Depoda 4 adet var, siz 5 adet istediniz. Adetleri azaltın." from `details`, and the item is read again. 400 `EQUIPMENT_COURSE_HAS_NO_STUDENTS` is said under the course.
- `?studentId=` loads that student into the list.

## 6. Geri al `/panel/equipment/:itemId/loans/:loanId/return`

The student, the item and how many are outstanding; the quantity (default all, 1 to outstanding); the condition as radio buttons with no default: **Sağlam** (back in storage), **Hasarlı** and **Kayıp** (both leave the total; the screen says the total goes down by that many and that Sayımı düzelt can correct it); the returned-on day (default today). A closed loan shows "closed" and no form; a gift cannot be taken back. After saving it goes to `from` (safe `/panel` paths only) or the item page. 409 `EQUIPMENT_RETURN_TOO_MANY` and friends are said in words and the loan is read again.

## 7. Excel'den yükle `/panel/equipment/import`

The key screen. Three steps on one page.

1. **Upload:** the columns (**Malzeme tipi**, **Adet**, optional **Not**) with format and example, the rules (up to 500 rows, up to 1 MB, a duplicate name in the file is merged and summed), the template buttons (`.xlsx` and `.csv`, in the page language, saved from an object URL) and the file field. The browser checks only the extension (`.xlsx` or `.csv`) and the 1 MB size, with its own words; **the file is never read or parsed in the browser**, it goes as it is to `POST /equipment/import/check?lang=` (multipart, field `file`). The check saves nothing.
2. **Preview:** every row of the file with its line number, name, quantity and status (**Yeni**, **Mevcut: 30 → 50**, or the error in words, which the API already writes as "Satır 7: ..."). For rows that already exist the person chooses **Ekle** (raise the total) or **Atla** (leave it) per row; new rows have no switch. Under the table the summary in words ("12 satır bulundu", the new ones, the raised ones with old and new totals, the skipped ones, the merged ones, the errors) updates at once, and the question "Bu değişiklikleri onaylıyor musunuz?" with **Evet, içe aktar** and **Hayır, vazgeç**. Nothing is saved before Evet. **Hayır** goes back to the upload with "Vazgeçildi; hiçbir şey kaydedilmedi.". When there is nothing to import (only errors) there is no Evet button, only a **Başka bir dosya yükle** button and the link to Malzeme ekle.
3. **Done:** what was saved ("n malzeme tipi eklendi, n malzemenin adedi artırıldı, n satır atlandı"), with **Malzeme listesine git** and **Başka bir dosya yükle**.

- **Confirm:** `POST /equipment/import/confirm` with the `checkToken` and every row that was not an error, skipped ones included with `skip: true`.
- **Stock changed** (409 `EQUIPMENT_STOCK_CHANGED`): the answer carries `details.check`, a fresh check. The preview is replaced by it, all choices start again, a warning says "Siz bakarken stok değişti. Yeni hâlini kontrol edip yeniden onaylayın.", and the person confirms again. Without `details.check` the page goes back to the upload.
- **429** says the hourly limit (30 files an hour) in words.
- Without the plan: the columns and the template stay, the file form does not.

## 8. Geciken iadeler and the student page

- **Geciken iadeler** `/panel/equipment/overdue`: the open loans past their expected day (`GET /equipment/loans/overdue`), 20 a page (`?page=`): student (link), item (link), how many are out, expected day, **Geri al**. Empty: "Geciken iade yok."
- **Student page** (`StudentEquipment.vue`, replaces the old placeholder): "Şu an elinde: n adet" (from `GET /students/{studentId}/equipment`), the open loans (item, quantity, days, **Gecikti**, **Geri al** with `from` set to the student page), the past loans below (**Geri alındı**, **Verildi, geri alınmayacak**), and a link to the Malzeme list. Past loans are paged with a **Daha fazla göster** button because `?page=` of the student page already belongs to the aidat history. Deleting a student who still has equipment out says 409 `STUDENT_HAS_EQUIPMENT_OUT` in words.

## 9. Error words

Every code of doc 34 section 8 has Turkish and English text in `t.errors.byCode` (a test in `src/i18n/errorCodes.test.ts` checks them all). `EQUIPMENT_NOT_AVAILABLE` uses the numbers of `details`; `EQUIPMENT_STOCK_CHANGED` is handled by the import screen. `ApiError.details` (the `details` object of the error body, or null) was added to the client for this.

## 10. Decisions where the spec was silent

- **History wording:** "X için N adet verildi (geri alınacak)" instead of the dative "X'a ...", because the Turkish suffix depends on the name and a wrong one reads badly.
- **Flash with numbers:** `auth/flash.ts` keeps only keys, so `equipmentFlash.ts` keeps parameters (name, numbers) in memory for one page change.
- **`totalPages`** is missing from the equipment pages in doc 34; `totalPagesOf` computes it from `totalElements` and `size`.
- **No "get one loan" route:** the Geri al screen pages through `loans?status=ALL&size=100` of the item to find the loan.
- **Geri al on the list** only while some is out; **Sil** only when the item was never given out (none out now, no give-out in the history, no 409).
- **Student page:** "Daha fazla göster" instead of `?page=` for past loans (section 8).
- **ExportForm:** the date texts became optional and `no-dates` hides the date fields and sends no dates.
- **New import rows** have no Ekle/Atla switch (the API only lets existing ones be skipped).

## 11. Not built

- Per-piece tracking, serial numbers, photos, prices or costs of items.
- Reminders or messages for overdue loans.
- Editing a loan (only Geri al).
- Importing returns or loans from a file.

**Review fixes (2026-12-11):** the list: the search is on the right of the row without a visible label (placeholder "Malzeme adı girin", `aria-label` "Malzeme ara"), the **Geciken iadeler** pill on the same row, left. **Malzeme ekle** (small, + icon) and **Excel'den yükle** (small, green, upload icon). The import page: **Şablonu indir** buttons are green with the download icon; the file input is the shared `FilePicker` (button **Dosya seç** with the upload icon and the file name or "Dosya seçilmedi"); the check button reads **Yükle** (it still runs the check and preview first); the confirm buttons read **Evet** / **Hayır**.

**Review fixes (2026-12-12):** the search box and **Ara** (and **Temizle**) stay on one row; the box shrinks instead of the button wrapping.

**Owner 2026-12-27 (two tables):** Malzemeler and Verilenler are two tables, shown one at a time. The switch (`.seg`, like Duyurular / Etkinlikler) has its own row above the filters, not in the filter line (`?tab=loans`).
