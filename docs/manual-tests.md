# Manual tests (owner)

What to try by hand in a real browser, for the parts that are built. Automated tests (`npm test`) cover the logic; this list
covers what only a person can check: real email, Google and Apple, real devices, and how the pages feel.

**Where:** https://kursbul.app (live, uses the test database). Keep **F12 → Console** open: red lines that mention
"Content Security Policy" mean `public/_headers` needs a fix.
**Devices:** at least one desktop browser and one phone. Try both light and dark mode (it follows the device setting).
**Accounts:** use only test accounts (Gmail `+` aliases are fine). Never real customer data.

How to report: the item number, what you did, what you saw, a screenshot if the page looks wrong. Mark each item ✅ / ❌ below
or in the issue.

Last updated: 2026-12-10 (sections 14 to 17 added for UI 8, UI 9, UI 10 and Üyelik; the rows 7.37 to 7.47, 8.30 to 8.38 and 9.39 to 9.50 added for the API gaps change; items marked * are for the owner).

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
| 3.5 | **Bilgiler:** upload a logo (JPEG / PNG under 10 MB; there is no cover photo); try a 15 MB file and a PDF | Good files show at once; the others get a clear message |
| 3.6 | **Bilgiler:** add, edit and remove a key person | Saved after "Kaydet" |
| 3.7 | **Konumlar:** add a location with İl / İlçe / Mahalle and an address; use "Haritada bul" | Coordinates appear (the map itself comes later); save works |
| 3.8 | **Konumlar:** answer the accessibility questions; leave one unanswered | Saving asks for the missing answer |
| 3.9 | **Konumlar:** make another location "Ana konum"; delete a location | The main mark moves; a location used by a course cannot be deleted (message) |
| 3.10 | **Ekip → Davet gönder** to a new kurum account (register one first with 1.2) | An email with a code arrives; the new account enters it on `/panel/new` ("Davet kodum var") and joins |
| 3.11 | Signed in as that new member | "Rolünüz: Kurum çalışanı"; Ekip and Ayarlar show a short note instead of the controls |
| 3.12 | As the owner: **Rolü değiştir** on the member to Kurum yöneticisi, then back | The member's role changes; the member sees the new role after reload |
| 3.13 | As the owner: remove the member; revoke an unused invitation | Both disappear from the list |
| 3.14 | **Üyelik** | A tinted plan card with "Ücretsiz dönem" large and its end date; limits read "en çok N" (no "lansmandan sonra"); no banner; "Plan detayları" table with lines, Profesyonel tinted; no buy button on the web |
| 3.15 | **Ayarlar → Kurumu sil** only with a throw-away kurum | A password dialog opens (an email code for accounts without a password; no password box on the page); afterwards the account is back at `/panel/new` |
| 3.16 | Phone: open each Kurum page | No sideways scrolling of the page; the menu rows scroll on their own; buttons easy to tap |
| 3.17 | **Bilgiler → Çalışma saatleri** on a kurum without hours | "Henüz eklenmedi" and "Çalışma saatlerini ekle"; save without pressing it and reload: still "Henüz eklenmedi" (and a kurum that had hours keeps them) |
| 3.18 | Press "Çalışma saatlerini ekle" | Hafta içi chosen, Pazartesi–Cuma 09:00 and 18:00, "Resmi tatillerde kapalı" ticked, and a heading "Kurum sayfanızda şöyle görünür" above a box with with "Hafta içi 09:00–18:00, Hafta sonu kapalı, Resmi tatillerde kapalı" (one line each). "Vazgeç" takes it back to "Henüz eklenmedi" |
| 3.19 | Example 1: Hafta içi 08:00–17:00, save, reload | Hafta içi is chosen again with 08:00 and 17:00 |
| 3.20 | Example 2: Özel seçim; Pazartesi and Salı 10:00–16:00, Çarşamba to Cuma 12:00–18:00, Cumartesi 08:00–12:00, Pazar not "Açık"; save, reload | Özel seçim is chosen again with the same rows; the text reads "Pzt–Sal 10:00–16:00, Çar–Cum 12:00–18:00, Cumartesi 08:00–12:00, Pazar kapalı, Resmi tatillerde kapalı" |
| 3.21 | Example 3: Her gün 12:00–18:00, untick nothing else, save, reload | Her gün chosen; "Her gün 12:00–18:00, Resmi tatillerde kapalı" |
| 3.22 | Switch Hafta içi → Özel seçim → back to Hafta içi, then Özel seçim → Her gün after unticking Pazartesi | The first switch keeps every time; going back uses the first open day's range |
| 3.23 | Untick "Resmi tatillerde kapalı", save, reload | Stays unticked; the text says "Resmi tatillerde açık" |
| 3.24 | Set closing before opening (shortcut range, then one day in Özel seçim) and save | Nothing is sent; "Kapanış saati, açılış saatinden sonra olmalı." under the field (under that day's row in Özel seçim); focus goes to the field; a day left without a time asks for both |
| 3.25 | Özel seçim with no day "Açık", save | Accepted; reads "Her gün kapalı, Resmi tatillerde kapalı" |
| 3.26 | "Ek not (isteğe bağlı)": type "Arife günleri 13:00’e kadar", save, reload | Stays under the picker; the English page reads "Extra note" |
| 3.27 | Hours already saved | No "Vazgeç" and no way to remove them (only change); the kurum page in English reads "Weekdays 08:00–17:00, Weekends closed, Closed on public holidays" |
| 3.28 | Phone (375 px) and Özel seçim | No sideways scrolling; each day's times sit under its name and tick; every control easy to tap |
| 3.29 | Keyboard only | Tab reaches every radio (arrows move between modes), tick, time field and "Çalışma saatlerini ekle"; focus is visible; a screen reader says the group "Çalışma saatleri", the days as "Günler", and each time field with its day ("Pazartesi açılış saati") |
| 3.30 * | Side menu | Genel bakış, Kurum, Kurslar, Öğrenciler, ... and Bildirimler last; Bildirimler opens the list inside the panel; the bell opens the same page |
| 3.31 * | Genel bakış with nothing waiting | "Bekleyen bir şey yok." plus a line saying what would show here; no "Kurum sayfanızı görün" link on this page |
| 3.32 * | Kurum bilgileri | The link "Kurum sayfanızı görün" is on the title row at the right (opens in a new tab); one Kaydet at the bottom; no "Kurum" sub-title, no "Diğer bağlantı", no "Görseller seçer seçmez…"; ages are two boxes with a dash; Ekle and the hint share a row; the contact note has an info icon and "En az biri zorunludur." |
| 3.33 * | Konumlar form | Haritada bul gives no "Adresten bir konum önerdik" line; no extra OpenStreetMap line under the map (the MapLibre credit stays); coordinates as "41.01303, 28.98090" at the right beside "Pini kaldır"; Kaydet below "Yakındaki toplu taşıma"; no Vazgeç |
| 3.34 * | A venue map on a course or kurum page, and the Kurs ara map | No second OpenStreetMap line under them |
| 3.35 * | Ekip → Davet gönder | Rol is a dropdown; the send button is small with a paper-plane icon; no "Ekip üyeleri" heading, no launch note; pending invitations start at the same left edge as the members |
| 3.36 * | Ayarlar | Only "Kurumu sil" and what goes with it; clicking it opens a dialog with the password; wrong password shows the message at the top |
| 3.37 * | Hesabım → Bildirimler (kurum account) | The e-mail boxes read "Yeni başvuru", "Başvuru durum güncellemeleri", "Yeni mesaj" |
| 3.38 * | Phone (375 px): the panel menu | One scrolling row; Kurum's pages follow the Kurum item in the same row when one is open |
| 3.39 * | Konumlar → open a location with a pin → **Durak öner** | Within a second or two a list of named stops within 800 m (name, mode, distance), nearest first; no line numbers; "© OpenStreetMap contributors" under the list; the map view returns to where it was. Tick one, **Seçili durakları kaydet**: it moves to "Kayıtlı duraklar"; asking again marks it "Zaten kayıtlı". Check a few names against the real street (bus, tram, metro, ferry) |
| 3.40 * | Konumlar → remove the pin (or open a location without one), press **Durak öner** | "Durak önermek için önce haritada pini yerleştirin."; with the network cut / map not loading: "Harita yüklenemediği için durak önerilemiyor. …" |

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
| 4.14 | Draft: **Yayınla** | "Kursunuz yayında."; status "Yayında"; the main button is now **Başvuruya kapat**; pressing it gives **Başvuruya aç** |
| 4.15 | **Yayınla** with a kurum that has no location and no service area | A message that the kurum needs a location (PROVIDER_INCOMPLETE), the course stays a draft |
| 4.16 | Menu **Diğer işlemler → Kopyala** | A new draft "<name> (kopya)" opens with the message |
| 4.17 | Menu → **Taslağa al** on a published course; then → **Arşivle** (dialog) | Draft again; after archiving the form is read only, with a note, and **Kopyala** still works |
| 4.18 | Menu → **Sil** on a course without applications, then on one that has applications | The first is deleted and you return to the list; the second says in words that it has applications and offers archiving |
| 4.19 | Two browsers: edit the same course in both, save in A, then save in B | B shows "Bu kurs siz düzenlerken değişti." with **Son hâlini yükle**; what B typed stays visible; after loading, B's changes are listed and **Değişikliklerimi geri getir** puts them back |
| 4.20 | List: status links with counts, no sort select, "İndirimli" next to a discounted course, "açık / kapalı" for published courses | The address holds `?status=`; reload and back keep it |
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
| 7.12 | Search a name (try a Turkish letter written without its accent), pick a course, a source, **Durum**, **Sırala**, then reload and go back | The address holds `?q=&course=&status=&source=&sort=`; the list follows; reload and back keep them; "Filtreleri temizle" resets |
| 7.13 | A search with no result | "Aramanıza uyan öğrenci yok" with the clear button |
| 7.14 | A student page: change the first name, **Kaydet**; in a second browser change the same student first | The saved message; in the second browser "Bu öğrenciyi başka biri değiştirmiş." with **Son hâlini yükle** |
| 7.15 | **Pasife al**, then **Aktif yap**; on a student with an application enrolment try **Pasife al** | Status words change; the refusal for the application enrolment is said in words |
| 7.16 | **Kişisel ücret:** **Düzenle** on a paid course, type 1.100,50, **Kaydet**; then **Kişisel ücreti kaldır** | "1.100,5 TL" shows with "Kursun ücreti: ..." under it; the hint "Boş bırakırsanız kursun ücreti kullanılır." is visible; after removing it shows "Kursun ücreti" again. Typing "abc" is refused under the field; a free course takes no personal price |
| 7.17 | **Kaydı bitir** on a manual enrolment (empty date, then a past date); an enrolment from an application | The enrolment moves to "Bitti" with its end date; the application enrolment has no end button, only the reason |
| 7.18 | **Başka bir kursa ekle** (with and without the İndirim tick); try a full course and a course the student's age does not fit | Enrolled with a message; the refusals are said in words |
| 7.19 | Delete: a manual student, then a student from an application or a join code | The manual one asks (names the student, "Bu işlem geri alınamaz.") and is deleted; the others show the rule and have no delete button |
| 7.20 | The Aidat, Yoklama and Malzeme parts of a student page | Aidat shows the payment history, Malzeme what the student holds, Yoklama the attendance (or links to each course’s Yoklama tab); a plan without the feature shows a calm note |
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
| 7.37 * | **Kurslar** with a published course that has new applications and a pending join, and one course Kursbul put on hold (admin panel) | The row shows "N yeni" (links to the course's Başvurular tab) and "N katılım isteği" (links to Üyeler); the held course shows the pill "Kursbul tarafından durduruldu" with the note under it. A course with neither shows nothing extra |
| 7.38 * | **Kurslar** tab numbers (Tümü, Yayında, Taslak, Arşivde); open the Network tab | The numbers are right and come from one `courses/counts` request, not one list request per status |
| 7.39 * | A course page: the **Üyeler** tab number | It shows the pending joins of this course only; accept or reject one and the number goes down |
| 7.40 * | **Öğrenciler**: the numbers on Tümü, Aktif, Pasif; then search a name, pick a course or a source | The numbers follow the search, the course and the source (not the tab you are on); clearing the filters brings the full numbers back |
| 7.41 * | **Öğrenci ekle** with two courses: the first from today, the second with a start date next month and (if it has an İndirim) the discount tick; **Kaydet**; open the Network tab | One `POST /students` with `courses`; the student page shows both courses with their own start date and the kept price |
| 7.42 * | Add a student with a course that refuses (a full course, or a child outside the age band) | A message under the courses; **no student is created** (all or nothing); the typed fields are still there |
| 7.43 * | A student page: the line under **Kişisel ücret** ("Kursun ücreti: 1.200 TL / ay"); a student in a course that became free | The price shows without a delay; "Kurs ücretsiz" for the free course |
| 7.44 * | A course with a pending join: **Üyeler** → the line "En geç ... tarihine kadar yanıtlayın" | The date is the day the API gives (30 days after the request); no date is invented when the API gives none |
| 7.45 * | **Öğrenciler** → **Yoklamayı Excel'e aktar**: no tick, then tick; all courses, then one course | Without the tick nothing downloads and the tick is asked for; with it a `kursbul-yoklama...xlsx` file comes with a Course column; one course narrows it; the token is not in the address (Network tab) |
| 7.46 * | Phone (375 px) and English: the new rows of the course list, the student list header and the export form | No sideways scrolling; no "Kurum"; the words "new", "join requests" read well |
| 7.47 * | Keyboard only: the export button, the course select, the tick, the course-list links | Everything reachable; the focus is visible |

## 8. Yoklama (UI 12b)

Sign in as a kurum owner (and later as staff). Have a published course with a weekly schedule (for example Monday 18:00 and Wednesday 17:30), two or three active students enrolled in it (one with an enrolment that starts next week, so it is not on today's list) and one passive student who is still enrolled.

| # | Test | Expected |
|---|---|---|
| 8.1 | Open the course page | The tabs read Bilgiler, Program ve ücret, Başvurular, Üyeler, **Yoklama**, Kurs alanı; Yoklama is marked on all three of its pages |
| 8.2 | Yoklama on a course with no yoklama | "Henüz yoklama alınmamış", the reason, and **Yoklama al** (also at the top) |
| 8.3 | **Yoklama al** | The date and time are now, on the Turkish clock; under them the lesson-time buttons (today's lessons first, then the most recent past ones); the students enrolled today are listed unticked, the passive one with the word "Pasif"; "Gelen 0  Gelmeyen 3" at the bottom |
| 8.4 | Tick two students | The count follows ("Gelen 2  Gelmeyen 1") at once; the unticked one shows **Not** with "Sağlık bilgisi yazmayın."; ticked ones show no Not field |
| 8.5 | **Hepsini işaretle**, then **Hiçbirini** | All ticked then none; the notes typed earlier come back for unticked rows |
| 8.6 | Click a lesson-time button for a past lesson | Date and time change; the list reloads (the student whose enrolment starts later is not there for a past date); ticks of students still on the list stay |
| 8.7 | Set the date by hand to a day before any enrolment | "Bu günde kayıtlı öğrenci yok", a link to the Üyeler tab, and **Kaydet** is disabled |
| 8.8 | Set the date three days ahead, then **Kaydet** | "Yoklama en çok bir gün sonrası için alınabilir." under the time; nothing is saved. Tomorrow at the same time is accepted |
| 8.9 | Back to now, tick two, write a note for the third ("hasta"), **Kaydet** | The yoklama's page opens with "Yoklama kaydedildi."; the same ticks and the note are there |
| 8.10 | The list (Yoklama tab) | The yoklama is on top: long Turkish date, time, "Gelen 2  Gelmeyen 1", "Oluşturan: ..." with your name; no dot between the counts |
| 8.11 | Take a second yoklama at the same minute, then **Kaydet** | The message about the same time under the time field, with the link "Aynı saatteki yoklamayı aç" that opens the first one |
| 8.12 | Take a second yoklama for the same day at another time | Saved; the list has two rows for that day, newest first |
| 8.13 | Open one, tick the absent student, change the time by a few minutes, **Kaydet** | "Yoklama kaydedildi."; the list shows the new counts and "Düzenleyen" with your name |
| 8.14 | Open the same yoklama in a second browser, save a change there, then save a change in the first | "Bu yoklamayı başka biri değiştirmiş. Son hâli yüklendi; değişikliklerinizi yeniden yapın." and the latest list is shown |
| 8.15 | **Sil** | A dialog names the date and time, says "Bu işlem geri alınamaz."; Vazgeç keeps it; confirming returns to the list with "Yoklama silindi." |
| 8.16 | List with many yoklamas, then a date range | Pages of 20 with the address holding `?page=`; `?from=&to=` follow the fields; reload and Back keep them; a range with the start after the end is refused under the field; "Filtreleri temizle" resets |
| 8.17 | **Excel'e aktar** with the KVKK box unticked | A message under the box; nothing is downloaded |
| 8.18 | Tick it, pick this month, **İndir** | A file `kursbul-<course>-yoklama-<from>-<to>.xlsx` is saved; the page says it was downloaded; F12, Network: the request has no token in its address (the Authorization header is used) |
| 8.19 | Open the file in **Excel** (and in Numbers or LibreOffice if you have them) | Sheet Yoklama with Tarih, Saat, Öğrenci, Durum (Geldi / Gelmedi) and Not, one row per student per yoklama, oldest first; sheet Bilgi with the KVKK warning; Turkish letters are right |
| 8.20 | Export with an empty end date; with a range over a year; with the start after the end | One day only; the first two of the other cases are refused under the fields before asking the server |
| 8.21 | Export many times in a row (the limit is 30 an hour) | After the limit "Bir saatte en çok 30 dosya indirebilirsiniz." |
| 8.22 | **Plan notice:** with a Starter plan (or the free period over, enforcement on) open the Yoklama tab, one yoklama and `/attendance/new` by hand | The list and the yoklama are readable (ticks disabled, notes visible), Excel still works; a calm notice "Yoklama Profesyonel planda. ..." with a link to Üyelik; no Yoklama al, Kaydet or Sil; the new page shows only the notice |
| 8.23 | A course that is archived | Yoklama can still be taken and read |
| 8.24 | Staff member (3.10) takes a yoklama and exports | Works as for the owner |
| 8.25 | Student page of a student in two courses | Under Yoklama: each course with a link "Yoklama" that opens that course's Yoklama tab, and one sentence that the full history comes later |
| 8.26 | **Phone (375 px):** take a yoklama, then open one | No sideways scrolling; every student row is easy to hit with a thumb (the whole row is the tick); the bar with the count and **Kaydet** stays at the bottom and does not cover the last row; date and time fields and the lesson buttons are usable |
| 8.27 | Keyboard only: the date and time, a lesson button, the ticks (Space), the note, **Kaydet**, **Sil** with the dialog, the Excel form | Every control reachable in a sensible order, visible focus, Esc closes the dialog and returns focus; a screen reader announces the count when it changes |
| 8.28 | Dark and light mode on the list, the tick list and the Excel form | Text readable; the pressed lesson button, the notes and the messages are clear |
| 8.29 | English: all of the above | No "Kurum" and no Turkish leftovers; "Present" and "Absent" counts; the file stays Turkish |
| 8.30 * | A student page → **Yoklama** (a student who has been in a few yoklamas in two courses) | The summary shows the number of lessons, Geldi and Gelmedi (Geldi + Gelmedi = lessons); the list shows the newest first with the date and time, the course, a pill and the note; each row opens that yoklama |
| 8.31 * | The same section: choose a course, then a date range, **Filtrele**; **Filtreleri temizle** | The summary and the list follow (the summary counts everything that matches, not only the page); more than 10 marks give **Önceki** / **Sonraki**, and the aidat history above keeps its own page |
| 8.32 * | A student with no yoklama; a passive student with old yoklamas | The first says "Bu öğrenci için kayıtlı yoklama yok."; the passive one still shows the history |
| 8.33 * | A course's **Yoklama** tab: pick a student, **Filtrele** | The address holds `?student=`; only the yoklamas with that student are listed, each with Geldi / Gelmedi, and the line of numbers shows; **Filtreleri temizle** removes it |
| 8.34 * | **Yoklama al** at a time that already has a yoklama | The message under the time field, and the link **Aynı saatteki yoklamayı aç** opens exactly that yoklama (also when the day has more than 100 yoklamas, or when you move an open yoklama onto another one's time) |
| 8.35 * | Open a yoklama, tick a student as present and write a note ("15 dakika geç"), **Kaydet**, reload | The note stays; edit it and save again: the new text stays. A note over 500 characters is refused under the field, also on a present student |
| 8.36 * | The student page after 8.35 | The note shows on that mark |
| 8.37 * | The English page of 8.30 to 8.35 | No "Kurum"; "Came" and "Missed"; no Turkish leftovers |
| 8.38 * | Phone (375 px) and keyboard: the student Yoklama section and the student select | No sideways scrolling; everything reachable |

## 9. Aidat (UI 12c)

Sign in as a kurum owner (and later as staff). Have, if you can, one published course for each way of paying: **Aylık** (monthly, for example 1.200 TL), **Yıllık**, **Dönemlik**, **Ders başına** and **Tek seferlik**, plus one free course. Enrol three or four students in the monthly course: one with a **Kişisel ücret** (for example 900 TL, set on the student page), one that started in a past month, one that is passive. Kursbul only records: nothing in this section should look like a bill, a receipt or an invitation to pay.

| # | Test | Expected |
|---|---|---|
| 9.1 | Open the monthly course | The tabs read Bilgiler, Program ve ücret, Başvurular, Üyeler, Yoklama, **Aidat**, Kurs alanı; Aidat is marked on both of its pages. The panel menu has **Aidat** after Öğrenciler |
| 9.2 | Open the **Aidat** tab of the monthly course | A short line that only records are kept; the picker with **Önceki**, a month and a year select and **Sonraki**; under it this month in words ("Aralık 2026"); "0 öğrenci kayıtlı, toplam 0 TL"; the students listed as **Kaydı yok** with their price ("Ücret 1.200 TL", "Ücret 900 TL (kişisel ücret)") |
| 9.3 | **Ödendi** on a student | A small form: "Kaydedilecek tutar: 1.200 TL", **Farklı tutar gir**, the paid-on date (today), a note with "Sağlık bilgisi yazmayın.", **Kaydet**, **Vazgeç**. **Vazgeç** writes nothing |
| 9.4 | **Kaydet** | "Ad Soyad için kayıt eklendi." at the top; the student moves to the recorded block with **Ödendi**, "1.200 TL", the paid-on date; the header line reads "1 öğrenci kayıtlı, toplam 1.200 TL"; no "farklı tutar" mark |
| 9.5 | **Ödendi** on the student with a personal price | The amount to record is 900 TL (not the course price, never the İndirim price even if the course has one) |
| 9.6 | **Ödendi**, **Farklı tutar gir**, type `1250,50`, **Kaydet** (then the same with `1250.50` on another student) | Both save as "1.250,50 TL"; the row shows the small "farklı tutar" mark; hover or long press names the price at the time. A letter in the amount, or an amount of 0, is refused under the field |
| 9.7 | Set the paid-on date after today, then **Kaydet** | Refused under the field; nothing is saved |
| 9.8 | **Önceki** and **Sonraki**; pick another month in the select; reload; use Back | The address holds `?period=`; the words follow; reload and Back keep the period; **Sonraki** stops about two years ahead |
| 9.9 | **Yalnızca kaydı olmayanlar** | Only the students with **Kaydı yok** stay |
| 9.10 | Tick two students, then **Seçilenleri ödendi olarak kaydet** | "n öğrenci seçili" in a bar at the bottom; after saving "2 kayıt eklendi."; both are recorded with their own price |
| 9.11 | Record one student, then in a second browser tab tick that same student (before reloading it) and use the bulk button | The student is listed under "Atlanan öğrenciler" with "Bu dönem için zaten kayıt var."; nothing is duplicated |
| 9.12 | **Birkaç dönem** on a student: first period this month, "Kaç dönem" 3, **Art arda ekle**, take one out with **Çıkar**, **Kaydet** | "Ad Soyad için 2 dönem kaydedildi."; going to the following months shows the records there. Trying a period that already has a record: a message in the form and nothing is saved (all or nothing) |
| 9.13 | In **Birkaç dönem** try to add more than 36 periods (set the first period back a few years first) | "En çok 36 dönem seçebilirsiniz."; periods more than two years ahead are not added |
| 9.14 | Click a recorded row | The record page: student (a link), course, period in words, amount, paid-on day, note, **Ödendi**, who recorded it and when. A record with a different amount says what the price was |
| 9.15 | **Düzelt**: change the amount, the day and the note | "Kayıt düzeltildi."; the details show the new values; "Son düzenleyen" appears |
| 9.16 | Open the same record in a second browser, change it there, then **Düzelt** in the first | "Bu kaydı başka biri değiştirmiş. Son hâli yüklendi; değişikliklerinizi yeniden yapın." and the latest values |
| 9.17 | **İptal et** with an empty reason | "İptal nedenini yazın."; no dialog |
| 9.18 | **İptal et** with a reason | A dialog: "Kayıt iptal edilsin mi?", "Kayıt iptal edilir; geçmişte görünmeye devam eder."; **Vazgeç** cancels nothing; confirming shows "Kayıt iptal edildi.", the status **İptal edildi** with the reason, and no forms. There is no Sil anywhere |
| 9.19 | Back to the list after a cancel | The record is still there, grey, **İptal edildi**, and not in the header total; the student is also listed as **Kaydı yok** again and can be recorded again for that period |
| 9.20 | **Excel'e aktar** with the box unticked, then ticked, this month | A message under the box first; then a file `kursbul-<course>-aidat-<from>-<to>.xlsx` is saved and the page says so; F12, Network: no token in the address |
| 9.21 | Open the file in **Excel** (and Numbers or LibreOffice if you have them) | Sheet Aidat with Dönem ("Aralık 2026"), Öğrenci, Kurs, Tutar (a number cell), Farklı tutar (Evet / Hayır), Ödeme tarihi, Not, Durum (Kayıtlı / İptal edildi), İptal nedeni; the cancelled row is marked; sheet Bilgi with the KVKK warning, the scope, the range, the count and the total (cancelled ones not counted); Turkish letters are right |
| 9.22 | Export with an empty end date; a range over a year; the start after the end | One day only; the other two are refused under the fields before asking the server |
| 9.23 | **Yıllık** course | The picker names the first month of the twelve ("Mart 2026 - Şubat 2027"), **Önceki** and **Sonraki** move a whole year; students that started in different months show their own twelve months; recording one stores that student's own year |
| 9.24 | **Dönemlik** course | A start date and a "Dönem adı" field; recording with the name "Güz dönemi" shows "Güz dönemi (14 Eylül 2026)" on the record |
| 9.25 | **Ders başına** course | A lesson date; recording and the list follow that date |
| 9.26 | **Tek seferlik** course | No picker, only a note that the price is one time; the records say "Tek seferlik"; no **Birkaç dönem** |
| 9.27 | The free course | The tab says "Bu kurs ücretsiz" with a link to Program ve ücret; no list, no buttons |
| 9.28 | Panel menu **Aidat** (`/panel/dues`) | A table with Dönem, Kayıt sayısı, Toplam for this year to today and a "Genel toplam" row (no charts); the cancelled record is not in it; amounts like "3.600,50 TL" |
| 9.29 | Change the dates and the course, **Göster**; reload; Back | The address holds `from`, `to` and `courseId`; the table follows; a start after the end is refused under the field; a range over about five years or before 2000 shows the API's message in words |
| 9.30 | The list of paid courses on that page | Only courses with a price, each opens that course's Aidat tab; the free course is not listed |
| 9.31 | **Excel'e aktar** on the menu page | "Tüm kurslar"; the same KVKK tick; the file has the records of all courses |
| 9.32 | Student page of a student with records | Under **Aidat**: course (a link to the record), period in words, amount, paid-on day, status; newest first; cancelled ones grey; a student with none says "Bu öğrenci için aidat kaydı yok." |
| 9.33 | **Plan notice:** with a Starter plan (or the free period over, enforcement on) open the Aidat tab, a record and `/panel/dues` | The list, the record, the totals, the history and the Excel file all work; a calm notice names the plan; no **Ödendi**, **Birkaç dönem**, checkboxes, bulk bar, **Düzelt** or **İptal et** |
| 9.34 | Staff member (3.10) records, corrects and cancels | Works as for the owner |
| 9.35 | **Phone (375 px):** the tab, the form, the bulk bar, the record page, the table of `/panel/dues` | No sideways scrolling on the page (the table may scroll inside its own box); the picker wraps; rows and buttons are easy to hit; the bulk bar stays at the bottom and does not cover the last row |
| 9.36 | Keyboard only: the picker, **Ödendi** and its form, a checkbox (Space), the bulk button, **Düzelt**, **İptal et** with the dialog, the Excel form | Every control reachable in a sensible order, visible focus, Esc closes the dialog and returns focus; a screen reader says the period, the status words and the "farklı tutar" mark |
| 9.37 | Dark and light mode on the tab, the forms, the record and the table | Text readable; the grey cancelled rows, the "farklı tutar" mark and the messages are clear |
| 9.38 | English: all of the above | No "Kurum" and no Turkish leftovers; "Paid", "No record", "Cancelled"; the file stays Turkish; the word "receipt" or "invoice" appears nowhere |
| 9.39 * | The **Aidat** tab of a course that became free (price removed after it had records) | The note "Bu kurs ücretsiz" and the old records, newest first (cancelled ones grey); no **Ödendi**, no checkboxes, no period picker; no error message |
| 9.40 * | The Aidat tab of a course that was always free | The note and "Bu kurs için kayıtlı aidat yok." |
| 9.41 * | A **Dönemlik** course: **Birkaç dönem** with two terms; name the first "Güz dönemi", leave the second empty; **Kaydet** | Two records; the first shows "Güz dönemi", the second only its date |
| 9.42 * | The same with no name | Both records are saved with dates only (no error) |
| 9.43 * | A **Aylık** course: **Birkaç dönem** | No name fields are offered |
| 9.44 * | **Aidat** menu page with records in two courses | A table "Kurslara göre" lists each course, its count and total; the figures add up to the "Genel toplam"; a course name opens its Aidat tab. With a course filter chosen the table is not shown |
| 9.45 * | **Aidat** menu page → **Ödeme durumu** | One row per active student of a course with aidat: name, course, "Şu güne kadar ödendi" and **Gecikti** or **Ödendi**; a student paid in advance shows a later date and **Gecikti** if this month is not recorded; a per-term course shows "–" and the note about it |
| 9.46 * | Choose the chip **Gecikenler**, then pick a course (the select is on the right of the chips); then **Zamanında ödenenler**; then **Hepsi** | Gecikenler: only students with no record for this period (`?overdue=1&statusCourse=`); Zamanında ödenenler: the ones that are not overdue (`?paid=1`); one chip is always selected; reload and back keep it; the totals above do not reload |
| 9.47 * | Record the missing month for an overdue student, come back | The student is no longer listed as overdue; "Geciken öğrenci yok." when nobody is |
| 9.48 * | A passive student and a student whose enrolment ended | Not listed |
| 9.49 * | The wording of the whole **Ödeme durumu** block | Plain "siz" Turkish; it says Kursbul takes no payment; nothing reads like a debt, a fee or a reminder |
| 9.50 * | English, phone (375 px), dark mode of 9.39 to 9.49 | No "Kurum"; "Overdue", "Paid until"; tables do not break the page |

## 10. Malzeme (UI 12d)

Sign in as a kurum owner (then as staff). Have a Pro plan (or enforcement off), a few students (one in a course with other students) and a small Excel file you can edit. Kursbul keeps counts, not single pieces: nothing in this section should talk about serial numbers, prices or reminders.

| # | Test | Expected |
|---|---|---|
| 10.1 | Open the panel menu | **Malzeme** is after Aidat. A kurum with no items sees an empty state that says Kursbul keeps the counts, with **Malzeme ekle** and a link to the upload |
| 10.2 | **Malzeme ekle**: leave it empty, then type a name and `2.5`, then `30` | The first two are refused under the fields; the third saves, goes to the list with a message; the row shows Toplam 30, Öğrencilerde 0, Depoda 30 |
| 10.3 | **Malzeme ekle** again with the same name in other capitals (`FORMA`) and quantity 20 | "Bu malzeme zaten var (Forma, 30 adet). Adedini artırmak ister misiniz?" with **Adet artır**; it opens with 20 filled in and "Yeni toplam: 50"; saving shows "Forma: 30 → 50" |
| 10.4 | **Sayımı düzelt**: no reason, then **Kayboldu** with 2, then **Sayım düzeltmesi** with a total below what students hold | A reason is required; Kayboldu lowers the total ("Yeni toplam: 48"); the third is refused with the number of pieces out |
| 10.5 | **Ver** on an item: do not choose loan or gift, then add two students and make the sum larger than Depoda | The choice is required (no default); the sum is refused with both numbers; "Toplam n adet verilecek. Depoda: m." changes while typing |
| 10.6 | **Ver** as **Geri alınacak** with an expected day, then as **Geri alınmayacak** | A gift has no expected-day field; the item page shows the open loans and the history in words ("Ece Yılmaz için 2 adet verildi (geri alınacak)") |
| 10.7 | **Ver** to a whole course (pick a course with students, quantity 1) | Every student of the course gets a loan; a course with no students says so under the course |
| 10.8 | Open the student page of one of them | The Malzeme section says "Şu an elinde: n adet" and lists the open loans with **Geri al**; **Geri al** returns to the student page afterwards |
| 10.9 | **Geri al** with part of the quantity as **Sağlam**, then the rest as **Kayıp** | The condition is required (no default); the first lowers what is out and raises Depoda; **Kayıp** lowers Toplam, and the screen said so before saving |
| 10.10 | Give an item with an expected day in the past (type the day by hand), then open **Geciken iadeler** and the list | The list has "Geciken iadeler: n"; Geciken iadeler shows the student, the item, the day and **Geri al**; the item page marks the loan **Gecikti**; with none overdue the line is gone |
| 10.11 | Try **Sil** on an item with pieces out, then on one with none | No **Sil** button while pieces are out; with none the dialog names the item; if a loan exists in history the page explains and points to Sayımı düzelt |
| 10.12 | Open the same item in two tabs, change the name in one, then in the other | The second says someone changed it, loads the latest values and keeps none of the typed ones |
| 10.13 | **Excel'den yükle**: the page | The columns (Malzeme adı, Adet, Not), the rules, the green template buttons with the download icon, the file picker (**Dosya seç** + upload icon, "Dosya seçilmedi" until a file is chosen, then its name; Tab reaches it and Enter or Space opens the chooser), the green **Yükle** button; **Şablonu indir** downloads a `.xlsx` and a `.csv` in the page language |
| 10.14 | Choose a `.txt` file, then a text file renamed to `.xlsx`, then a 2 MB `.xlsx` | `.txt` and 2 MB are refused in the browser with no request; the renamed one goes to the check and the API's own message about the file is shown in words |
| 10.15 | Fill the template with 3 new items, 2 existing ones, one row with a letter as the quantity, and one name twice; upload it | The preview lists every row with its line; new rows say Yeni, existing ones show "30 → 50"; the error row says "Satır n: ..." in red with an icon; the repeated name is merged and its lines are named in the summary; nothing is saved yet |
| 10.16 | In the preview switch one existing row to **Atla** | The summary moves it to "atlanacak" at once; nothing is saved |
| 10.17 | **Hayır** | Back to the upload with "Vazgeçildi; hiçbir şey kaydedilmedi."; the list is unchanged |
| 10.18 | Upload again and **Evet** | The done step says how many were added, raised and skipped; the list shows the new numbers; the skipped item is unchanged |
| 10.19 | Stock changed: in tab A check a file that raises Forma; in tab B raise Forma by hand; in tab A press **Evet** | Tab A says "Siz bakarken stok değişti. Yeni hâlini kontrol edip yeniden onaylayın." and shows the fresh preview with the new totals; pressing **Evet** again saves |
| 10.20 | Upload a file where every row is wrong | The preview shows the errors, there is no **Evet** button, only **Başka bir dosya yükle** and the link to Malzeme ekle |
| 10.21 | Upload more than 30 files in an hour (or ask the API owner to lower the limit) | The page says the hourly limit in words |
| 10.22 | **Excel'e aktar** on the list | No date fields; the KVKK tick is required; the file `.xlsx` downloads |
| 10.23 | Starter plan (or Üyelik with no Malzeme) | A calm notice; the list, an item, the student section and the Excel file are readable; no Malzeme ekle, Ver, Adet artır, Sayımı düzelt, Geri al, Sil or upload form |
| 10.24 | Staff account (not the owner) | All of the above works the same for staff |
| 10.25 | **Phone (375 px)**: the list, Ver, Geri al, the import preview | No sideways scrolling that hides an action; the preview rows are readable and the Ekle / Atla choice is easy to hit; the columns table turns into stacked lines |
| 10.26 | Dark and light mode on the list, Ver, the preview and Geciken iadeler | Text readable; the Gecikti mark, the error rows and the messages are clear |
| 10.27 | Keyboard only: the list, Ver (students, quantities, radio buttons), the import steps | Every control reachable in a sensible order, visible focus, the focus moves to the message or title after each step, Esc closes the delete dialog |
| 10.28 | English: all of the above | No "Kurum" and no Turkish leftovers; the template and the Excel file stay in the language chosen; error texts are English |

## 11. İlgi alanları (UI 5)

Sign in as a normal user (not a kurum account). The list needs the reference branches the API serves.

| # | Test | Expected |
|---|---|---|
| 11.1 | Open **Profilim** | The tabs read Profil, **İlgi alanları**, Güvenlik, Giriş yöntemleri, Verilerim |
| 11.2a | A group has more than 10 branches | Only the first 10 chips show, then a **+ Daha fazla** chip that opens the rest of that group; a ticked chip stays visible; typing in the search shows every match |
| 11.2 | Open **İlgi alanları** | A short intro that says Kursbul will tell you about new courses and that nothing is sent yet; skeleton rows while loading; then one group per course type (Spor, Sanat, Müzik, El işi ve hobi, Eğitim), each with checkboxes; "0 / 20 seçildi"; **Kaydet** is off and a line says there is nothing to save |
| 11.3 | Tick two branches | The count follows ("2 / 20 seçildi"); **Kaydet** turns on |
| 11.4 | Untick one again so the choice is as saved | **Kaydet** is off again (nothing is sent) |
| 11.5 | Tick two, **Kaydet**, reload the page | "İlgi alanlarınız kaydedildi." at the top; the same two are still ticked after the reload |
| 11.6 | Untick everything, **Kaydet**, reload | Saved; nothing ticked after the reload |
| 11.7 | Tick 20 branches, then try a 21st | The 21st does not tick; a message says at most 20 and to remove one first; **Kaydet** still works for the 20 |
| 11.8 | Type part of a name in **Branş ara**, with capital **I** and **İ** (for example "ISI", "İNG") | The list narrows; Turkish letters match the Turkish way; groups with no match disappear; a search with no match says so. Ticked branches stay ticked while the search changes |
| 11.9 | Switch to English | Group names and branch names are English, no Turkish leftovers, the text never says "Kurum" |
| 11.10 | Sign in as a **kurum manager** and open `/account/interests` by typing the address | No İlgi alanları tab; a calm note says interests are for user accounts; no error |
| 11.11 | Phone (375 px), dark and light mode, keyboard only | Rows are easy to tap, nothing scrolls sideways, the focus ring shows, every checkbox is reachable in order |

## 12. Kurs ara, kurs sayfası, kaydettiklerim (UI 6)

Built and browser-checked by Claude 2026-12-08; for the owner: you need the API with some published courses (a few with a discount, one online, one with an exact address) and internet access for the map (OpenFreeMap, no setup). Test once signed out, once as a normal user (verified), once as an unverified user and once as a kurum manager.

| # | Test | Expected |
|---|---|---|
| 12.1 | Open `/courses` signed out | Search box, filters, rows (never cards), the count, no sign-in wall; the tab title reads "Kurs ara · Kursbul" |
| 12.2 | Tick a type, set an age, press **Ara** | The address now holds `types=` and `age=`; the list follows; the page is back at page 1 |
| 12.3 | Press the browser's back button, then forward | The earlier filters and results come back each time; no stale list |
| 12.4 | Copy the address into a new tab | The same search, the same filters ticked |
| 12.5 | Type nonsense into the address (`?types=FOO&age=abc&page=-3&x=1`) | The page still opens; the bad parts are ignored |
| 12.6 | Sort by **Yakınlık** without a place | Not offered, or the page says to choose a place first; never a raw error code |
| 12.7 | Choose a city and a district; then press **Konumumu kullan** and allow it | The place filter follows; the address holds a point rounded to 2 decimals (about 1 km), never a full-precision coordinate |
| 12.8 | Press **Mesafeyi artır** on an empty result | The radius grows one step and the list reloads; **Tüm aramayı temizle** clears everything except the list or map choice |
| 12.9 | Phone (375 px): open **Filtreler** | A full-width panel with a close control and "Sonuçları göster (n)"; focus moves into it and back to the button on close; Escape closes it |
| 12.10 | **Filtreleri temizle** inside the panel | The filters go; the text, the place and the sort stay |
| 12.11 | Switch to **Harita** with the basemap set | Pins appear; panning or zooming loads the new area; the list under the map shows the same courses as links; a note says courses without an address and online courses are in the list |
| 12.12 | Open **Harita** with no place chosen, then zoom far out | The map opens fitted to where the courses are; zoomed out, round count bubbles show (no pins, no error); pressing a bubble zooms to it; once the view is about a city, pins appear |
| 12.12a | Choose a city and district, switch to **Harita** | Teardrop pins in the app blue, a number in the head when a place has several courses; the box opens above the pin |
| 12.13 | Tick **Çevrimiçi** on the map | A note says online courses are not on the map |
| 12.14 | Open the map with the network to `tiles.openfreemap.org` blocked (dev tools) | A calm note instead of the map, a link to the list, the attribution, the hidden-address line |
| 12.15 | Map with the keyboard only | Zoom buttons reachable; every pin is a button; Enter opens the box; Escape closes it; the course links under the map work |
| 12.16 | Click a pin | A small box with course name, provider and price; the link opens the course page |
| 12.17 | Reload the map page after panning | The map starts at the chosen place, not at where you panned (the address holds only the filters) |
| 12.18 | Open a course with a discount | Old price struck through, the new price, "%10 indirim" or "150 TL indirim", and "31 Ocak'a kadar" when it ends; the word is **indirim**, never "kampanya" |
| 12.19 | Tick **İndirimli kurslar** | Only discounted courses; price filter and price sort use the discounted price |
| 12.20 | Open a course page signed out | Name, provider link, schedule, price, place, accessibility, transit; main action **Başvur**; the title is the course name · Kursbul |
| 12.21 | Press **Başvur** signed out | Sign-in opens; after signing in you return to the apply form (see section 13) |
| 12.22 | On a course with a phone or email, tap each | The link opens (tel or mailto); nothing visible changes; the network tab shows one `contact-tap` request per tap with no body and no token in the address |
| 12.23 | Press **Başvur** and look at the network tab | One `apply-start` request; the page still moves on if the request fails |
| 12.24 | Website and social links on the course and provider pages | Only http and https links open; a link with another scheme shows as plain text |
| 12.25 | Text written by a kurum with line breaks | Breaks are kept; HTML typed in it shows as text, never as markup |
| 12.26 | Open `/courses/does-not-exist` and `/providers/does-not-exist` | A calm "not found" page with a link to **Kurs ara** |
| 12.27 | Open a provider page | About, locations, courses as rows; courses link to their pages |
| 12.28 | Heart on a row, signed out | A link to sign-in that returns to the same search with its filters |
| 12.29 | Heart as a verified user | Fills at once; the same course is filled on the course page and on `/saved`; pressing again removes it |
| 12.30 | Heart as an unverified user | Leads to the verify-email page, no save is sent |
| 12.31 | Sign in as a kurum manager | No heart and no **Başvur** on rows and course pages |
| 12.32 | Save courses until the limit | A message at the top says the limit is reached and to remove one; the heart does not fill |
| 12.33 | Open `/saved` | Rows, newest saved first; the title "Kaydettiklerim · Kursbul" |
| 12.34 | Remove a course on `/saved` | It leaves the list; the message at the top offers **Geri al** and stays until your next action (no timer); **Geri al** puts it back |
| 12.35 | Empty `/saved` | "Beğendiğiniz kursları kalp ile kaydedin; burada toplanır." and **Kurs ara** |
| 12.36 | Reload the page while signed in | Hearts fill again after a moment (saved ids are loaded, not stored in the browser) |
| 12.37 | Send many map requests quickly (pan fast for a minute) | At 60 a minute the page says how long to wait ("20 saniye"); it recovers after the wait |
| 12.38 | Phone (375 px) on search, map, course, provider and saved | Nothing scrolls sideways; every control is at least 44 px tall; the filter panel and map controls are easy to tap |
| 12.39 | Dark and light mode on the same pages | Text readable; the struck price, the discount word and the map box keep their contrast; the map looks right in both |
| 12.40 | English | All strings English, no Turkish leftovers, the text never says "Kurum" (it says provider) |
| 12.41 | Application storage in the browser tools | Only `kursbul.lang`; no search, saved or tracking data stored |

## 13. Başvurular (UI 7)

Built and browser-checked by Claude 2026-12-08 (local API, the demo Kız Voleybol Okulu with a tryout, health warnings and a girls-only rule): 13.1, 13.5, 13.9 (with the health consent), 13.10 (appears), 13.11, 13.14, 13.15, 13.16, 13.20, 13.24, 13.26, 13.27, 13.29 (empty), 13.31, 13.32 (not with another time zone) and 13.34 passed. Still for the owner: the rest, above all 13.33 (Kabul et), 13.35, 13.36, 13.28 (STAFF), 13.37 to 13.39. Needs the API with: an Eğitim course with a grade range, a Sporlar course for girls only (or boys only) with an age range and health warnings, a course with a tryout, a course that does not take applications, and two kurum managers (OWNER and STAFF) on one kurum. Use test accounts and test children's names only. Test as a verified user, as a manager, and signed out.

| # | Test | Expected |
|---|---|---|
| 13.1 | Signed out, press **Başvur** on a course | Sign-in opens; after signing in you are back on the apply form |
| 13.2 | Open the apply form as a kurum manager | A calm note and a link to the panel; no form |
| 13.3 | Open the apply form of a course that does not take applications | A calm message and a link back to the course; no form |
| 13.4 | Apply with **Kendim** | Names and birth date are filled from your account and cannot be typed over; send works; the new application page opens with "Başvurunuz gönderildi." |
| 13.5 | Apply with **Çocuğum**, a child under 18 | A guardian block appears, filled with your name and phone; the guardian consent box is there and unticked |
| 13.6 | Change the child's birth date to an adult age | The guardian block and its consent disappear |
| 13.7 | Apply with **Başka biri**, an adult | Fields start empty; no guardian block |
| 13.8 | Look at every consent box on a new form | None is ticked; each has a link to its text (opens in a new tab) and the version |
| 13.9 | Send without ticking the privacy consent | Nothing is sent; the message sits at the box and the page moves to it |
| 13.10 | Type a height or tick "destek ihtiyacı", then clear it again | The health consent box appears with the first answer and goes away when the health answers are gone |
| 13.11 | Send health answers with the consent ticked; open the application | The answers are in their own "Sağlık bilgisi" block |
| 13.12 | Enter only a height, no weight (Sporlar) | A message at the weight field says both or neither |
| 13.13 | Open an Eğitim course | A grade select is shown and required; no height or weight; a grade outside the range is said at the field |
| 13.14 | Open a course with health warnings | The warning text is shown with a tick that must be set before sending; if a report is required it says Kursbul never asks for or stores the report |
| 13.15 | Open a girls-only (or boys-only) Sporlar course | The gender rule is said at the gender field; the wrong gender is said before sending |
| 13.16 | Enter an age outside the course's age range | The age range is said at the birth date field before sending |
| 13.17 | Apply twice to the same course for the same person | A message with a link to Başvurularım |
| 13.18 | Send more applications than the daily limit | The page says how long to wait ("... saat sonra"), in words |
| 13.19 | Reload the page halfway through | The form is empty again (nothing is saved); the address never holds a name or a date |
| 13.20 | Open Başvurularım | Newest first; course, for whom, provider, status word, sent date; a tryout row shows date and place; the filter tabs change `?status=` in the address |
| 13.21 | Empty Başvurularım | "Henüz başvurunuz yok." and **Kurs ara** |
| 13.22 | Open an application, press **Başvuruyu geri çek** | A question first; after confirming the status reads Geri çekildi and the button is gone |
| 13.23 | Open an accepted application, press **Kurstan ayrıl** | A question first; after confirming the status reads Ayrıldı |
| 13.24 | Press **Sağlık bilgisi onayını geri çek** | A question first; the health block disappears and the application stays |
| 13.25 | Open an application (both sides) | **Konuşmayı aç** opens the conversation with the kurum (see 15.3) |
| 13.26 | As a manager (OWNER) open **Başvurular** | The default is **Yeni**, oldest first; the filters and the sort are in the address; the menu number matches the unseen count |
| 13.27 | Open a new application, go back | The "Yeni" word is gone from that row and the menu number is one lower; the status did not change |
| 13.28 | Sign in as STAFF of the same kurum | The same list and the same actions as the OWNER |
| 13.29 | Open Kurslar › course › **Başvurular** | Only that course's applications; the tab label shows the new count |
| 13.30 | **İncelemeye al** | Status İnceleniyor; the message at the top says so |
| 13.31 | On a tryout course, **Seçmeye çağır** with a time in the past | Refused at the time field |
| 13.32 | **Seçmeye çağır** with a future time and a place | Status Seçme bekleniyor; as the applicant, the time shown is the same Turkish clock time you typed (compare once with the browser set to another time zone) |
| 13.33 | **Kabul et** | The message says the person is now in Öğrenciler and the course's Üyeler tab; check both lists |
| 13.34 | **Kabul etme** with a reason and a note | The form says "Başvuran bu nedeni ve notu görür."; as the applicant, the reason and note are shown on the application |
| 13.35 | **Kurstan çıkar** on an accepted application | A note, the same warning, then a question; the applicant's page shows the status and the note |
| 13.36 | Two managers on the same new application: both open it, one presses **İncelemeye al**, then the other presses **Kabul etme** | The second sees "Bu başvuru başka bir yönetici tarafından güncellendi." and the page now shows the new state |
| 13.37 | Phone (375 px) on the form, Başvurularım, the panel list and the application page | Nothing scrolls sideways; controls at least 44 px tall; on the application page the actions are below the answers |
| 13.38 | English | All strings English, no Turkish leftovers, the text never says "Kurum" |
| 13.39 | Keyboard only | The whole form can be filled and sent; after an error the first wrong field has focus; the dialogs trap focus and Esc closes them |
| 13.40 | Application storage and the network tab | Nothing about applications in local or session storage; no name, date or health value in any address |

## 14. Kurs alanı, Kurslarım, bildirimler (UI 8)

Browser-checked by Claude 2026-12-09 (kurum side) and 2026-12-10 (member side: davet kodu, Kurslarım, read marks, notifications). Still for the owner: phone, English, keyboard, and a second kurum manager.

| # | Test | Expected |
|---|---|---|
| 14.1 | As a kurum, open a course › **Kurs alanı**, add a duyuru, pin it | It shows first for members; the pin can be removed |
| 14.2 | Add an etkinlik with a date and place | Members see it with the Turkish clock time; past events move down |
| 14.3 | As a user, **Davet kodu ile katıl** with a course's code | A "waiting for the kurum" state; after the kurum accepts, the course is in **Kurslarım** |
| 14.4 | Open the course space as a member, read a duyuru | The kurum sees the read count go up (for example 0/1 → 1/1) |
| 14.5 | The bell / **Bildirimler** after a new duyuru | A new item with a link to the course space; opening it clears the count |
| 14.6 | Close or expire a davet kodu, then try it | A clear message; no join |
| 14.7 | Phone (375 px), English, keyboard | As in 13.37 to 13.39 |

## 15. Mesajlar and application steps (UI 9)

Browser-checked by Claude 2026-12-10: send, poll, read marks, the unread badge, step lines (gönderildi, incelemeye alındı, geri çektiniz), "Konuşmayı aç" on both application pages. Still for the owner: everything below marked with *.

| # | Test | Expected |
|---|---|---|
| 15.1 | As a user, **Mesaj gönder** from a course or kurum page, then reply as the kurum in another browser | Both see the messages without reloading (within a few seconds); the unread badge goes up and clears on opening |
| 15.2 | Long message, line breaks, a link-looking text | Wraps inside the bubble; shown as plain text; the time sits at the bubble's right edge |
| 15.3 | Apply to a course of a kurum you already wrote to | The same conversation gets a quiet centred line "Başvurunuz gönderildi · <kurs>"; no unread count, no notice |
| 15.4 * | As the kurum: Seçmeye çağır, Kabul et, Kabul etme | A line for each step on both sides; the seçme line has the time and place; the conversation moves to the top of the list |
| 15.5 | Click a step line | It opens that application (the user's or the kurum's page) |
| 15.6 * | **Şikayet et** on a kurum message (user side) | A reason form; after sending, a calm confirmation; the message stays |
| 15.7 * | **Engelle** the kurum, then try to write | Writing is closed with a message; the kurum is in Hesap › Engellenen kurumlar; unblocking opens it again |
| 15.8 * | Phone (375 px), English, keyboard | List and thread fit; on a phone the thread opens on its own page; English never says "Kurum" |

## 16. Kurum genel bakış, istatistikler, admin (UI 10)

Browser-checked read-only by Claude 2026-12-10. Admin actions were not clicked on real data.

| # | Test | Expected |
|---|---|---|
| 16.1 | Kurum **Genel bakış** `/panel` | What is waiting, in words, one link per line (new applications, pending joins, messages); each link opens the right list |
| 16.2 | **İstatistikler** | Numbers match the lists; empty periods say so in words |
| 16.3 * | Admin: sign in with 2FA, open a kurum, a user, a report | Lists load; search and filters work; **Tüm filtreleri temizle** resets them |
| 16.4 * | Admin: suspend and restore a test account; delete a test item | A question first; the result shows at the top; nothing happens to other records |
| 16.5 * | Admin: transit stops and **Listeye ekle** (promote a "Diğer" branch name) | Saved; the new branch appears in the kurum branch picker |

## 16a. Aidat hatırlatması (payment reminder)

Needs the API branch `feat/aidat-reminders`. Not browser-checked yet.

| # | Test | Expected |
|---|---|---|
| 16a.1 | Course Aidat tab of a monthly, paid course | Quiet **Ödeme hatırlatması** section: "Kapalı" and **Aç**, with the one help line |
| 16a.2 | **Aç**, pick 3 and 10, **Kaydet** | "Hatırlatma kaydedildi."; "Her ayın [3] – [10] arası" with **Kapat**; reload keeps it |
| 16a.3 | Pick a start day after the end day, **Kaydet** | A message under the selects; nothing is sent |
| 16a.4 | **Kapat** | "Hatırlatma kapatıldı."; back to "Kapalı" |
| 16a.5 | Aidat tab of a yearly, per-term, per-session, one-time or free course | No reminder section |
| 16a.6 | A kurum on a plan without Aidat | The plan note; the section only says what is set, no buttons |
| 16a.7 | A student of the course on the first day of the range (and, unpaid, on its last day) | Bildirimler shows the FIRST / LAST sentence; it opens the course in Kurslarım |
| 16a.8 | Ayarlar → Bildirimler as a user | **Aidat hatırlatmaları** switch (default on); a manager does not see it |
| 16a.9 | English, phone (375 px) | English wording ("1st and 5th"); the selects wrap without overflow |

## 17. Üyelik (membership)

Not browser-checked by Claude as a kurum.

| # | Test | Expected |
|---|---|---|
| 17.1 * | As a kurum owner open **Üyelik** | Current plan (Varsayılan / Başlangıç / Profesyonel) and the comparison of the plans; buying says it is done in the app |
| 17.2 * | A plan-gated page (Yoklama, Aidat, Malzeme) on a plan without it | A calm note with a link to Üyelik; no broken page |

## 18. Excel files (2026-12-26)

Automatic tests pass; not tried by Claude signed in on the live site.

| # | Test | Expected |
|---|---|---|
| 18.1 * | **İstatistikler** → "Excel’e aktar" | `istatistikler-<gün-ay-yıl>.xlsx` downloads at once, with the period of the page and every course; first sheet "Özet" |
| 18.2 * | **Başvurular** → "Excel’e aktar" | The form asks for the course; "İndir" waits until one is chosen; without the KVKK tick it says to tick the box |
| 18.3 * | A course → **Başvurular** → "Excel’e aktar" | The same without the course question; the file name has the course |
| 18.4 * | Yoklama, Aidat and Malzeme exports | Same look, "Özet" first, the day of the download in the name |
| 18.5 * | In Excel: choose a course or a month in a yellow box on "Özet" | The numbers, tables and charts of that sheet change |

## Not testable yet

- The map on Konumlar (waits for the basemap file on our storage).
- Reviews (UI 9; the API part is postponed).
- Buying a membership (only in the iOS / Android app).
