# Tab: Kampanyalar (promotions)

**Planned, not certain (owner, 2026-12-06).** **Used by:** [user side](../sides/user.md) only (Hesap menu; inside Profilim on the phone). Entered by the Kursbul admin only ([../admin-panel.md](../admin-panel.md) section 3.11). Not part of the Kurum paneli.

Route `/promotions`, signed in. API: `kursbul-api/docs/28-promotions.md` (`GET /api/v1/promotions`).

## 1. What it is

Deals Kursbul makes with sponsors for its users. The owner's example: a sports brand gives Kursbul users 10% off on its website for one week, with a code. The user copies the code and uses it at the sponsor. Kursbul sells nothing and tracks nothing here.

## 2. Layout

```
Kampanyalar
Kursbul kullanıcılarına özel fırsatlar. Kodları ilgili markanın sitesinde kullanabilirsiniz.
───────────────────────────────────────────────────────────────────────
[logo] Örnek Spor'da %10 indirim                    13 Aralık'a kadar
       Tüm ürünlerde geçerli, kişi başı bir kullanım.
       Kod: KURSBUL10  [Kopyala]          Örnek Spor'un sitesine git ↗
───────────────────────────────────────────────────────────────────────
```

- Rows, newest order set by the admin. The sponsor's name is always visible, so the offer reads as theirs (advertising rules).
- **Kopyala** copies the code and shows "Kopyalandı" next to it for two seconds (the browser clipboard API; nothing is sent to us).
- The sponsor link opens in a new tab with `rel="noopener noreferrer"`; only `https` links from the API are shown (`safeUrl`).
- Ended offers are not shown.

## 3. States

Empty: "Şu an aktif bir kampanya yok." No error page beyond `ErrorState`.
