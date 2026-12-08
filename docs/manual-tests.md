# Manual tests (owner)

What to try by hand in a real browser, for the parts that are built. Automated tests (`npm test`) cover the logic; this list
covers what only a person can check: real email, Google and Apple, real devices, and how the pages feel.

**Where:** https://kursbul.app (live, uses the test database). Keep **F12 → Console** open: red lines that mention
"Content Security Policy" mean `public/_headers` needs a fix.
**Devices:** at least one desktop browser and one phone. Try both light and dark mode (it follows the device setting).
**Accounts:** use only test accounts (Gmail `+` aliases are fine). Never real customer data.

How to report: the item number, what you did, what you saw, a screenshot if the page looks wrong. Mark each item ✅ / ❌ below
or in the issue.

Last updated: 2026-12-07 (after UI 4, not yet browser-checked).

---

## 1. Sign-up and sign-in (UI 11, auth)

| # | Test | Expected |
|---|---|---|
| 1.1 | Register with email as **Kullanıcı** (user) | A 6-digit code arrives by email; after entering it you are signed in |
| 1.2 | Register with email as **Kurum hesabı** | Same; after sign-in you land on `/panel/new` ("create your kurum") |
| 1.3 | Wrong code 5 times | The code stops working; "send again" gives a new one |
| 1.4 | Sign in with email and password | You land on the home page (user) or the panel (kurum account) |
| 1.5 | Wrong password several times | A clear message, later a "too many tries" message; no crash |
| 1.6 | **Şifremi unuttum** | A code arrives; the new password works, the old one does not |
| 1.7 | **Google ile giriş** with a new Google account | You are asked for the account type and the consents once, then signed in |
| 1.8 | **Apple ile giriş** (only on kursbul.app) | Same as 1.7; with "Hide my email" the account still works |
| 1.9 | Reload the page; then close the tab and open kursbul.app in a new tab | Still signed in after the reload; signed out in the new tab (the sign-in is kept per tab on purpose, docs/auth.md) |
| 1.10 | Sign-up consents: open "Kullanım Koşulları" and "Aydınlatma Metni" links | The legal pages open and show "Sürüm: 2026-12-01" |

## 2. Account area `/account` (UI 2)

| # | Test | Expected |
|---|---|---|
| 2.1 | **Profil:** change first name, last name, phone; save; reload | Values stay |
| 2.2 | **Güvenlik → şifre değiştir** | Other sessions are signed out; you stay signed in with a message |
| 2.3 | **Güvenlik → e-posta değiştir** | A code goes to the new address; after it, sign-in works only with the new email |
| 2.4 | **Oturumlar:** sign in on a second device, end that session from the first | The second device is signed out at its next action |
| 2.5 | **Her yerden çıkış yap** | All devices are signed out, including this one |
| 2.6 | **Giriş yöntemleri:** link Google to an email account, then unlink it | Both work; unlinking the last way to sign in is refused |
| 2.7 | **Verilerim → indir** | A JSON file downloads; it holds your own data only |
| 2.8 | **Hesabı sil** with a throw-away account | Asks for the password (or an email code for Google / Apple accounts), then you are signed out and cannot sign in again |

## 3. Kurum panel (UI 3)

Sign in with a **kurum account that owns a kurum** (kurum1, kurum2 or kurum3).

| # | Test | Expected |
|---|---|---|
| 3.1 | Open `/panel` | The kurum name and "Rolünüz: Kurum yöneticisi" at the top of the menu |
| 3.2 | Open `/panel/new` by hand | You are sent back to `/panel` (only kurum accounts without a kurum see it) |
| 3.3 | **Bilgiler:** change "Hakkında" and the phone, save, reload | "Kurum bilgileriniz kaydedildi."; values stay |
| 3.4 | **Bilgiler:** empty both phone and email, save | Refused with a message asking for at least one |
| 3.5 | **Bilgiler:** upload a logo and a cover (JPEG / PNG under 10 MB); try a 15 MB file and a PDF | Good files show at once; the others get a clear message |
| 3.6 | **Bilgiler:** add, edit and remove a key person | Saved after "Kaydet" |
| 3.7 | **Konumlar:** add a location with İl / İlçe / Mahalle and an address; use "Haritada bul" | Coordinates appear (the map itself comes later); save works |
| 3.8 | **Konumlar:** answer the accessibility questions; leave one unanswered | Saving asks for the missing answer |
| 3.9 | **Konumlar:** make another location "Ana konum"; delete a location | The main mark moves; a location used by a course cannot be deleted (message) |
| 3.10 | **Ekip → Davet gönder** to a new kurum account (register one first with 1.2) | An email with a code arrives; the new account enters it on `/panel/new` ("Davet kodum var") and joins |
| 3.11 | Signed in as that new member | "Rolünüz: Kurum çalışanı"; Ekip and Ayarlar show a short note instead of the controls |
| 3.12 | As the owner: **Rolü değiştir** on the member to Kurum yöneticisi, then back | The member's role changes; the member sees the new role after reload |
| 3.13 | As the owner: remove the member; revoke an unused invitation | Both disappear from the list |
| 3.14 | **Üyelik** | Shows "Ücretsiz dönem" with its end date and "lansmandan sonra" limits; no buy button on the web |
| 3.15 | **Ayarlar → Kurumu sil** only with a throw-away kurum | Asks for the password (or an email code); afterwards the account is back at `/panel/new` |
| 3.16 | Phone: open each Kurum page | No sideways scrolling of the page; the menu rows scroll on their own; buttons easy to tap |
| 3.17 | **Bilgiler → Çalışma saatleri** on a kurum without hours | "Henüz eklenmedi" and "Çalışma saatlerini ekle"; save without pressing it and reload: still "Henüz eklenmedi" (and a kurum that had hours keeps them) |
| 3.18 | Press "Çalışma saatlerini ekle" | Hafta içi chosen, Pazartesi–Cuma 09:00 and 18:00, "Resmi tatillerde kapalıyız" ticked, and a line "Kurum sayfanızda şöyle görünür" with "Hafta içi 09:00–18:00, Hafta sonu kapalı, Resmi tatillerde kapalı" (one line each). "Vazgeç" takes it back to "Henüz eklenmedi" |
| 3.19 | Example 1: Hafta içi 08:00–17:00, save, reload | Hafta içi is chosen again with 08:00 and 17:00 |
| 3.20 | Example 2: Özel seçim; Pazartesi and Salı 10:00–16:00, Çarşamba to Cuma 12:00–18:00, Cumartesi 08:00–12:00, Pazar not "Açık"; save, reload | Özel seçim is chosen again with the same rows; the text reads "Pzt–Sal 10:00–16:00, Çar–Cum 12:00–18:00, Cumartesi 08:00–12:00, Pazar kapalı, Resmi tatillerde kapalı" |
| 3.21 | Example 3: Her gün 12:00–18:00, untick nothing else, save, reload | Her gün chosen; "Her gün 12:00–18:00, Resmi tatillerde kapalı" |
| 3.22 | Switch Hafta içi → Özel seçim → back to Hafta içi, then Özel seçim → Her gün after unticking Pazartesi | The first switch keeps every time; going back uses the first open day's range |
| 3.23 | Untick "Resmi tatillerde kapalıyız", save, reload | Stays unticked; the text says "Resmi tatillerde açık" |
| 3.24 | Set closing before opening (shortcut range, then one day in Özel seçim) and save | Nothing is sent; "Kapanış saati, açılış saatinden sonra olmalı." under the field (under that day's row in Özel seçim); focus goes to the field; a day left without a time asks for both |
| 3.25 | Özel seçim with no day "Açık", save | Accepted; reads "Her gün kapalı, Resmi tatillerde kapalı" |
| 3.26 | "Ek not (isteğe bağlı)": type "Arife günleri 13:00’e kadar", save, reload | Stays under the picker; the English page reads "Extra note" |
| 3.27 | Hours already saved | No "Vazgeç" and no way to remove them (only change); the kurum page in English reads "Weekdays 08:00–17:00, Weekends closed, Closed on public holidays" |
| 3.28 | Phone (375 px) and Özel seçim | No sideways scrolling; each day's times sit under its name and tick; every control easy to tap |
| 3.29 | Keyboard only | Tab reaches every radio (arrows move between modes), tick, time field and "Çalışma saatlerini ekle"; focus is visible; a screen reader says the group "Çalışma saatleri", the days as "Günler", and each time field with its day ("Pazartesi açılış saati") |

## 4. Courses (UI 4)

Sign in as a kurum owner or staff member. Have at least one location saved (3.7) and, for the "Yayınla" test, a complete kurum.

| # | Test | Expected |
|---|---|---|
| 4.1 | Panel menu → **Kurslar** with no course yet | "İlk kursunuzu ekleyin." with the text and a **Kurs ekle** button |
| 4.2 | **Kurs ekle**, fill a **Spor** course (name, Grup, a branch with a sub-branch, a place, ages, "Standart"), then the **Program ve ücret** tab (Tüm yıl, one lesson, Ücretsiz, no equipment, no other fees); **Kaydet** | "Kursunuz taslak olarak kaydedildi…"; the page is now `/panel/courses/<id>` with status "Taslak" |
| 4.3 | New course: press **Kaydet** with the name empty and no price answer | "Lütfen işaretli alanları düzeltin."; the messages are under the fields; the page jumps to the first tab that has one; nothing is saved |
| 4.4 | Choose **Eğitim** as the type | Ages are replaced by "İlk sınıf / Son sınıf" and "Tüm düzeyler"; the sports-only boxes (seçme, para, sağlık raporu) and the gender choice disappear |
| 4.5 | Branch list | Branches are grouped by category; "Diğer" shows a field for a typed name; sub-branches show only for a listed branch (at most 10) |
| 4.6 | Place: **Kurumun konumlarından biri** | A list of your locations (or "Konum ekleyin" when there is none). A club or school sees only this and "Çevrimiçi"; an individual teacher sees all five places |
| 4.7 | Schedule: add lessons, set an end before the start, then two lessons that overlap on one day, then back to back | Row messages for the first two; back to back is accepted; "Ders ekle" stops at 21 |
| 4.8 | Paid course with price 1200 and **Aylık**; İndirim **Yüzde** 10 | "Görünecek fiyat: ~~1.200 TL~~ 1.080 TL / ay". Try 100 %, then **Tutar** 1200: messages under the field. A free course shows "Ücretsiz kurslarda indirim olmaz." |
| 4.9 | Discount with an end date in the past | A note says it will not show; saving is still allowed |
| 4.10 | Equipment "Evet" with "Katılımcı satın alır" and no description; other fees "Evet" with an empty name | Messages under the fields; both fixed → saves |
| 4.11 | Unsaved changes | The bar "Kaydedilmemiş değişiklikler var · Vazgeç · Kaydet" sticks to the bottom; **Vazgeç** restores the saved values; the bar is gone after saving |
| 4.12 | Switch between **Bilgiler** and **Program ve ücret** with unsaved changes | The typed values are still there; one **Kaydet** saves both tabs |
| 4.13 | **Başvurular**, **Üyeler**, **Kurs alanı** tabs | "Çok yakında" |
| 4.14 | Draft: **Yayınla** | "Kursunuz yayında."; status "Yayında"; the main button is now **Başvuruları kapat**; pressing it gives **Başvuruları aç** |
| 4.15 | **Yayınla** with a kurum that has no location and no service area | A message that the kurum needs a location (PROVIDER_INCOMPLETE), the course stays a draft |
| 4.16 | Menu **Diğer işlemler → Kopyala** | A new draft "<name> (kopya)" opens with the message |
| 4.17 | Menu → **Taslağa al** on a published course; then → **Arşivle** (dialog) | Draft again; after archiving the form is read only, with a note, and **Kopyala** still works |
| 4.18 | Menu → **Sil** on a course without applications, then on one that has applications | The first is deleted and you return to the list; the second says in words that it has applications and offers archiving |
| 4.19 | Two browsers: edit the same course in both, save in A, then save in B | B shows "Bu kurs siz düzenlerken değişti." with **Son hâlini yükle**; what B typed stays visible; after loading, B's changes are listed and **Değişikliklerimi geri getir** puts them back |
| 4.20 | List: status links with counts, the sort select (Son güncellenen, En eski, Ada göre A–Z / Z–A), "İndirimli" next to a discounted course, "açık / kapalı" for published courses | The address holds `?status=` and `?sort=`; reload and back keep them |
| 4.21 | Staff member (3.10): add, edit, publish and delete a course | Everything works (staff can do the same as the owner for courses) |
| 4.22 | Phone (375 px): list, a course, the schedule rows, the discount section | No sideways scrolling of the page; list rows stack with their labels; the save bar does not cover the last field |
| 4.23 | Keyboard only: the **Diğer işlemler** menu (Enter opens, Tab through, Esc closes), the delete dialog, radio groups | Reachable, visible focus, Esc returns focus to the button |
| 4.24 | Dark and light mode on the list and the form | Text readable, the struck-through old price is grey, nothing glaring |

## 5. Legal pages

| # | Test | Expected |
|---|---|---|
| 5.1 | Footer links to Kullanım Koşulları, Aydınlatma Metni, Çerez Politikası | Each opens, with the version line |
| 5.2 | Switch the language to English | `/en/legal/...` pages in English |
| 5.3 | Phone: a page with a table | The table scrolls inside its own box, not the whole page |

## 6. General

| # | Test | Expected |
|---|---|---|
| 6.1 | Switch Türkçe / English in the header, reload | The choice stays |
| 6.2 | Keyboard only (Tab, Enter, Esc) on login, a form and a dialog | Every control can be reached; the focus ring is visible; Esc closes dialogs |
| 6.3 | Phone with large text (accessibility setting) | Nothing overlaps or gets cut off |
| 6.4 | An address that does not exist, e.g. `/xyz` | The "page not found" page |
| 6.5 | Console during all of the above | No red CSP errors |

## 7. Students and join codes (UI 12a)

Sign in as a kurum owner (and later as staff). Have a published course (with and without an active İndirim) and, for 7.26 to 7.30, a pending join (the user side of a join is only in the API and the mobile apps, so create one through the API with a second account).

| # | Test | Expected |
|---|---|---|
| 7.1 | The panel menu | **Öğrenciler** sits right after Kurslar and is marked when any students page is open |
| 7.2 | Öğrenciler with no student | "Henüz öğrenci yok" with **Öğrenci ekle** |
| 7.3 | **Öğrenci ekle**, leave everything empty, **Kaydet** | "Lütfen işaretli alanları düzeltin."; messages under Ad, Soyad and the birth date; nothing is saved; no health field anywhere |
| 7.4 | Add an adult (birth date 30 years back): names and birth date only | Saved; the student page opens with "Öğrenci eklendi." |
| 7.5 | Add a child (birth date 8 years back) without a guardian, then with guardian name, surname and a phone or email | The first is refused with the guardian line; the second saves. The student's own phone and email are not offered for a child |
| 7.6 | Add a student and tick a course without changing the date | The student is on the page with that course, starting today |
| 7.7 | Add a student with a course and a start date in the future | Saved; the course shows that start date |
| 7.8 | A course with an active İndirim: tick it in the add form | The tick **"İndirimli fiyat bu öğrenciye kalsın"** appears, unticked, with the discounted price. A course without İndirim shows no tick |
| 7.9 | Tick it, save, open the student | **Kişisel ücret** shows the discounted price, with the course's regular price under it |
| 7.10 | Same, but end the İndirim in another tab (Program ve ücret) before saving | A message that the course has no active discount now; nothing typed is lost; untick and save works |
| 7.11 | Öğrenciler list with a few students | Columns Öğrenci, Yaş, Kurslar, Kaynak, Uygulamada; a passive student shows "Pasif" under the name |
| 7.12 | Search a name (try a Turkish letter written without its accent), pick a course, a source, **Durum**, **Sırala**, then reload and go back | The address holds `?q=&course=&status=&source=&sort=`; the list follows; reload and back keep them; "Süzgeçleri temizle" resets |
| 7.13 | A search with no result | "Aramanıza uyan öğrenci yok" with the clear button |
| 7.14 | A student page: change the first name, **Kaydet**; in a second browser change the same student first | The saved message; in the second browser "Bu öğrenciyi başka biri değiştirmiş." with **Son hâlini yükle** |
| 7.15 | **Pasife al**, then **Aktif yap**; on a student with an application enrolment try **Pasife al** | Status words change; the refusal for the application enrolment is said in words |
| 7.16 | **Kişisel ücret:** **Düzenle** on a paid course, type 1.100,50, **Kaydet**; then **Kişisel ücreti kaldır** | "1.100,5 TL" shows with "Kursun ücreti: ..." under it; the hint "Boş bırakırsanız kursun ücreti kullanılır." is visible; after removing it shows "Kursun ücreti" again. Typing "abc" is refused under the field; a free course takes no personal price |
| 7.17 | **Kaydı bitir** on a manual enrolment (empty date, then a past date); an enrolment from an application | The enrolment moves to "Bitti" with its end date; the application enrolment has no end button, only the reason |
| 7.18 | **Başka bir kursa yaz** (with and without the İndirim tick); try a full course and a course the student's age does not fit | Enrolled with a message; the refusals are said in words |
| 7.19 | Delete: a manual student, then a student from an application or a join code | The manual one asks (names the student, "Bu işlem geri alınamaz.") and is deleted; the others show the rule and have no delete button |
| 7.20 | The Aidat, Yoklama and Malzeme parts of a student page | Each says it comes in a next step; nothing else |
| 7.21 | Course page → **Üyeler** | The course's students (with links), **Katılım kodu**, **Bekleyen katılımlar**; the tab label shows the number of pending joins |
| 7.22 | A course without a code: **Kodu oluştur** with no date, then with a date 200 days ahead, then 10 days ahead | The first two are refused under the field; the last shows the code, state "Açık" and the end date |
| 7.23 | **Kopyala**; paste somewhere | "Kod kopyalandı."; the pasted text is the 8 characters |
| 7.24 | **Kodu kapat**, **Kodu aç**; change the end date and **Tarihi kaydet**; **Kodu yenile** and cancel, then confirm | The state word changes; the dialog says the old code stops working at once; the code changes only after confirming |
| 7.25 | The explanation under **Katılım kodu** | It says in siz form that you give the code to the velis and Kursbul sends no SMS or email |
| 7.26 | A pending join: its card | The student's name, the account's display name (not an email), when it was asked, birth date and age, the guardian, the last day to answer, suggested matches with why |
| 7.27 | **Kabul et** as a new student; then another join matched to a suggested student; one for a course with an İndirim | The student appears in the list above and on Öğrenciler; the tick is shown only for the course with an İndirim and is unticked; the badge on the tab falls |
| 7.28 | A suggestion linked to another account or passive | Shown but not choosable, with the reason |
| 7.29 | **Reddet**, with and without a reason | A dialog asks first ("Bu işlem geri alınamaz."); after confirming the join is gone from the list |
| 7.30 | The note under the pending list | "Yanıtlanmayan istekler 30 gün sonra kendiliğinden kapanır." |
| 7.31 | **Plan notice:** with a Starter plan (or the free period over, enforcement on) open Öğrenciler, a student and Üyeler | Everything is readable; a calm notice "Öğrenci yönetimi Profesyonel planda. ..." with a link to Üyelik; no Öğrenci ekle, no write buttons, the student form is disabled |
| 7.32 | Staff member (3.10) does 7.4, 7.16 and 7.27 | Everything works as for the owner |
| 7.33 | Phone (375 px): list, add form, a student page, the Üyeler tab | No sideways scrolling; list rows stack with labels; the save bar does not cover the last field; date fields and the code are easy to use |
| 7.34 | Keyboard only: the search form, the add form (course tick, date), **Kabul et** form, the reject and renew dialogs | Every control reachable, visible focus, Esc closes a dialog and returns focus |
| 7.35 | English: all of the above | No "Kurum" or Turkish leftovers; roles read Provider manager / Provider staff |
| 7.36 | Dark and light mode on the list and the student page | Text readable; the code is easy to read |

## Not testable yet

- The map on Konumlar (waits for the basemap file on our storage).
- The public kurum page (UI 6), search (UI 6), applications (UI 7), messages and reviews (UI 9), the admin
  pages (UI 10).
- Buying a membership (only in the iOS / Android app).
