# Tab: Bildirimler (notifications)

**Used by:** both sides. Users at `/notifications` (public frame), provider managers at `/panel/notifications` (panel frame). One component. **UI step 8**, built. API: doc 20 (`notifications`, `notification-preferences`).

## 1. The bell

In the shared `SiteHeader`, for every signed-in, verified account: a bell with the unread count as a small round badge (99+ above 99). Its label is "Bildirimler, 3 okunmamış". It stays outside the folded menu, so it is one tap away on a phone. Users go to `/notifications`, managers to `/panel/notifications`, which also has its own item (Bildirimler, last) in the panel side menu.

The count lives in `src/composables/useUnreadNotifications.ts` (memory only). It is read when the account signs in, on every route change, and every 60 seconds while the tab is visible. Sign-out clears it. The inbox updates it after marking.

## 2. The inbox

- Newest first, 20 per page (`?page=`). A `.seg` **Tümü / Okunmamış** (`?unread=1`). **Tümünü okundu işaretle** marks all.
- A notification holds ids and a status only, so the sentence comes from the type and the status, worded for the side (a user "Başvurunuz kabul edildi"; a manager "Bir başvuran başvurusunu geri çekti"). Join notices (`kind: COURSE_JOIN`) have their own sentences. The course name is added when known (users from Kurslarım, managers from the kurum's course list); otherwise the line is left out.
- Time: "şimdi", "5 dakika önce", "2 saat önce" for the first day, then "9 Ara 14:05" in Istanbul time.
- Opening a row marks it read, then goes to: announcement or event to the course space (events with `?view=events`), an application notice to `/applications/:id` (manager: `/panel/applications/:id`), a join notice to Kurslarım (manager: the course's Üyeler tab), a message to Mesajlar. Some have nothing to open.
- Unread rows have a small dot and heavier text, no borders.

## 3. Preferences (`/account/notifications`)

"Bildirimler" under Profilim (`/account/notifications`). Only the EMAIL switches that do something today, as tick boxes: users have application status, tryout invitation and new messages; managers have new applications, application status and new messages. One **Kaydet** sends only those switches. Notes: in-app notifications always arrive, security emails (codes, password reset) are always sent.
