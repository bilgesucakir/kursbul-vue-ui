# Authentication in the web client

The API side is described in the API repo: `docs/13-auth.md`. This page covers what the web client does with it.

## Screens and flows

| Route | Screen | Calls |
|---|---|---|
| `/login` | Login | `POST /api/v1/auth/login`; Google and Apple buttons |
| `/register` | Register | `POST /api/v1/auth/register` (always 202), then an automatic login with the same credentials, then `/verify-email` |
| `/verify-email` | Email verification (6-digit code) | `POST /api/v1/accounts/{accountId}/email-verification/confirm` and `/resend` (60 s countdown) |
| `/forgot-password` | Forgot password | `POST /api/v1/auth/password-reset/request` (same message always), then `/confirm` (email + code + new password) |
| `/login/two-factor` | Second step of an **admin** sign-in: 6-digit code or recovery code (toggle) | `POST /api/v1/auth/2fa/verify` |
| `/admin/two-factor` | Admin enrolment (see Two-factor sign-in below) | `GET` / `POST /accounts/{accountId}/two-factor[/enrolment\|/confirm]` |
| `/social-signup` | Finish a Google / Apple sign-up | `POST /api/v1/auth/social/complete` |
| `/account` | The profile and the other account pages (see [tabs/profile.md](tabs/profile.md)); protected | `GET /api/v1/accounts/{accountId}`; logout (`POST /auth/logout`); "Tüm cihazlardan çıkış" (`POST /accounts/{accountId}/sessions/revoke-all`) |

No `/me` endpoints: the `accountId` comes from the login response and is kept in the session store.

**Router guards** (UX only; the API enforces access): pages with route meta `public` (home, course search, the not-found page) open without a login; any other page without a login goes to `/login`; `/panel/**` (`providerOnly`) is only for `PROVIDER_MANAGER` accounts, everyone else goes to `/` (the account type comes from `GET /api/v1/accounts/{accountId}`); logged in but email not verified goes to `/verify-email`; logged in on a login / register page goes to `/`. `/social-signup` without a pending social sign-in goes to `/login`, and so does `/login/two-factor` without a held two-factor challenge. `/admin/**` (`adminOnly`) is only for `ADMIN` accounts, everyone else goes to `/`. Pages with `userOnly` (Kurslarım, Başvurularım, Mesajlar, Bildirimler, Kaydettiklerim) send a provider manager to the panel, and `allowUnverified` lets a signed-in person with an unverified email open the page (the verify page).

**Register:** the API answers 202 for new and existing emails alike. If the automatic login then fails (e.g. the email already existed with another password) the screen says so and points to the login page.

## Form rules (checked in the browser before sending)

Same rules as the API (`src/validation.ts`, tested in `src/validation.test.ts`). The API checks again; these only give a clear message under the field first. On submit every field is checked, the wrong ones get a red message under them, and the page shows "Lütfen işaretli alanları düzeltin."

| Field | Rule |
|---|---|
| Ad, Soyad | required, at most 100 characters, starts with a letter; then letters of any language, spaces, apostrophes, hyphens and dots. Repeated spaces are collapsed |
| E-posta | required, at most 254 characters, one @, no spaces, a dot in the domain |
| Şifre (new) | 10 to 128 characters, at least one letter and one digit |
| Doğum tarihi | a full, real date (no 31 Şubat), not in the future, not before 1900, and **18 or older** |
| Kullanım Koşulları, Aydınlatma Metni | both boxes must be ticked. **The register button stays disabled until both are ticked**, on `/register` and `/social-signup`; if the form is still submitted (for example with Enter), it stops with "Devam etmek için Kullanım Koşulları ve Aydınlatma Metni kutularını işaretleyin." |

While a request is running the button is disabled, so a double click sends one request.

**Terms / privacy versions** sent at sign-up are constants in `src/constants.ts` (`"2026-12-01"` for now).

## Two-factor sign-in (admins)

An account of type ADMIN with two-factor on gets, from **every** first step (password `POST /auth/login`, Google, Apple), `{result: "TWO_FACTOR_REQUIRED", challengeToken, challengeExpiresIn}` instead of tokens (login also answers `result: "SESSION"` now). The client:

1. `session.login` and `handleSocialResult` hold the challenge in `src/auth/twoFactor.ts` (a module-level reactive object) and go to `/login/two-factor`, keeping the `?redirect` of the sign-in page. **The challenge token is in memory only**: never in `sessionStorage` / `localStorage`, never in the address, never logged. A reload drops it; the guard then sends the visitor to `/login`.
2. The page asks for the 6-digit code, or a recovery code (a toggle; `ABCDE-FGHJK`), checks the format in the browser, and calls `POST /auth/2fa/verify {challengeToken, code, deviceLabel}` (`session.verifyTwoFactor`). On success it starts the session like a normal sign-in (the refresh token goes to `sessionStorage` as always), drops the challenge and continues to the redirect or the home page.
3. The challenge lasts 5 minutes: the page counts it and says "Süre doldu, yeniden giriş yapın." with a link to `/login`. A wrong, reused or expired code is always the same 401 `INVALID_TWO_FACTOR_CODE` (shown as one sentence, and the field is emptied); 429 says too many tries. A wrong code keeps the challenge so the admin can try again until it expires.
4. **Enrolment** (`/admin/two-factor`, for an admin without two-factor): start, the key and the `otpauth://` address shown as **text** with a "Kopyala" button (no QR code, no library), confirm with the first code, then the recovery codes are shown **once** with a warning ("Bir daha gösterilmeyecek") and a "Hepsini kopyala" button. The key and codes live only in the page's memory and are dropped when the step is left. Any admin route answering 403 `ADMIN_2FA_REQUIRED` sends the admin here (`src/api/admin.ts` + `AdminLayout`).

New error codes shown as our own words: `INVALID_TWO_FACTOR_CODE`, `TOO_MANY_REQUESTS`, `TWO_FACTOR_ALREADY_ENABLED`, `TWO_FACTOR_NOT_STARTED`, `ADMIN_2FA_REQUIRED`. Turning two-factor off is SQL by the database owner only (API doc 23 section 9).

## Token storage decision

| Token | Where | Why |
|---|---|---|
| Access token (15 min) | JavaScript memory only (`src/auth/session.ts`) | Never written to disk; gone on reload |
| Refresh token (30 days, rotated on use) | `sessionStorage` | Survives a reload, cleared when the tab closes |

This is a **deliberate trade-off** because the API returns both tokens in the JSON body. Consequences:

- Any XSS on our origin can read the refresh token. That is why there is no `v-html`, no third-party scripts beyond the two sign-in scripts, and a strict CSP is **required in production** (below).
- `sessionStorage` is per tab: a new tab starts logged out. That is accepted.
- On a page reload the app uses the stored refresh token to get a new access token before the first route is shown.
- The API rotates refresh tokens and revokes the whole family if an old one is reused (theft detection).

**Planned improvement:** the API sets the refresh token as an `httpOnly; Secure; SameSite` cookie (path limited to the refresh and logout endpoints), so JavaScript never sees it. This needs an API change (cookie handling, CSRF consideration for the refresh endpoint, CORS with credentials or same-site hosting). Until then the above applies.

## API client behaviour (`src/api/client.ts`)

- JSON in and out; errors become `ApiError { status, code, message, retryAfter }` from the API's `{code, message}` body. A network failure is `ApiError` with status 0.
- Attaches `Authorization: Bearer ...` when the call is authenticated. The session refreshes the access token a little before it expires.
- On a **401** it asks the session for one refresh (`POST /api/v1/auth/refresh`) and retries the request **once**. Concurrent 401s share one refresh (single in-flight promise). If the refresh fails with a definite error the session is cleared and the app returns to `/login`.
- Public calls (login, register, refresh, social, reset) do not send a token and never trigger a refresh.
- Logout: `POST /auth/logout` with the refresh token (best effort), then local state is cleared either way. After "revoke all" the server already ended the session, so only local state is cleared.

## Error codes handled

Shown as Turkish text from `src/i18n/tr.ts` by `code`; server messages are never displayed.

`INVALID_CREDENTIALS`, `ACCOUNT_DISABLED`, `TOO_MANY_REQUESTS` and any 429, `CODE_COOLDOWN`, `SERVER_BUSY` (503), `VALIDATION_FAILED`, `WEAK_PASSWORD`, `UNDERAGE`, `INVALID_OR_EXPIRED_CODE`, `EMAIL_NOT_VERIFIED`, `INVALID_SOCIAL_TOKEN`, `INVALID_SIGNUP_TOKEN`, `SOCIAL_EMAIL_MISSING`, `ACCOUNT_EXISTS_UNVERIFIED`, `ACCOUNT_EXISTS`, `IDENTITY_IN_USE`, `PROVIDER_NOT_CONFIGURED`, `UNAUTHENTICATED`, `FORBIDDEN`. Anything else: a generic message.

## Google sign-in

1. Owner creates a Google Cloud OAuth **web** client. Authorised JavaScript origins: `http://localhost:5173` (dev) and the real site origins. The client id is public; put it in `.env.local` as `VITE_GOOGLE_CLIENT_ID` and in the API's `GOOGLE_CLIENT_IDS`.
2. The page loads `https://accounts.google.com/gsi/client` **only on pages with the button** (login). It calls `google.accounts.id.initialize` and `renderButton` (the official button).
3. The callback's `credential` (the ID token) goes to `POST /api/v1/auth/google`. Answer `SESSION` starts the session; `SIGNUP_REQUIRED` stores the signup token **in memory only** (10 minutes) and goes to `/social-signup` with prefilled names.
4. With an empty `VITE_GOOGLE_CLIENT_ID` the button is replaced by a short note.

The type declarations for the `google` and `AppleID` globals are in `src/external.d.ts` (no npm types package).

## Apple sign-in

1. Apple Developer: an App ID with Sign in with Apple, a **Services ID** (`com.kursbul.web`) with the web domain and return URL configured, and a key (.p8) for the API (the API needs it for token exchange and revocation, not the web client).
2. **Apple refuses `localhost`.** The domain must be a real, verified HTTPS domain, so the web flow only works on **`kursbul.app`** (and later the production domain). On localhost the button is shown disabled with the tooltip "Apple ile giriş yalnızca kursbul.app üzerinde çalışır".
3. `.env`: `VITE_APPLE_CLIENT_ID=com.kursbul.web`, `VITE_APPLE_REDIRECT_URI=https://kursbul.app/auth/apple/callback`. The API must have the Services ID in `APPLE_CLIENT_IDS`.
4. Flow: a random `rawNonce` is created and kept in memory; Apple gets only its SHA-256 (lowercase hex) as `nonce`; the popup (`usePopup: true`) returns `authorization.id_token` and `authorization.code` (and `user.name` on the first sign-in only). The client sends `identityToken`, `rawNonce`, `authorizationCode`, `firstName`, `lastName` to `POST /api/v1/auth/apple`. The script is loaded and the nonce prepared before the click so the popup is not blocked; a new nonce is made after every attempt.

## Apple sign-in for the Android app (2026-12-12)

The Android app (`com.kursbul.app`) signs in with Apple's web sign-in. Apple posts to the API, and the API redirects the browser to `https://kursbul.app/auth/apple/android?handoff=<one-time code>&state=<random>` (or `?error=cancelled|failed&state=...`). Design: section 5 of `docs/architecture.md` in the kursbul-android repo.

- **Android App Link.** On a phone with the app, Android opens the app for that address directly. It trusts this because `https://kursbul.app/.well-known/assetlinks.json` (file `public/.well-known/assetlinks.json`) lists the package and the signing-key fingerprint. It must be served with status 200, `Content-Type: application/json`, no redirect, and not as `index.html`; `public/_headers` sets the type and a one-hour cache. It holds four SHA-256 fingerprints (public by design): the **debug key** and, since 2026-12-26, the three **Play app signing keys** (Google signs new apps with a classic and a post-quantum key for Android 17 and newer, and a separate classic key for Android 16 and older). The **upload key** is not in it: phones never get an app signed with it.
- **The page** (`/auth/apple/android`, `AppleAndroidReturnView`) is seen only when the app is not installed or the link check failed. It says "Kursbul uygulamasına dönün" and, for `error=cancelled` or any other error, the matching one-line message. It has no links, images or buttons. It never uses the code: on mount it removes the query from the address bar (`history.replaceState`, same path), sends nothing to any API and logs nothing. `public/_headers` gives that path `Referrer-Policy: no-referrer` (replacing the site-wide value), `Cache-Control: no-store` and `X-Robots-Tag: noindex`.
- Not in any menu; no sign-in needed (route meta `open`).
- After a deploy, check with `curl -i https://kursbul.app/.well-known/assetlinks.json` (200, JSON, not HTML). Vite copies the dot-folder into `dist/` (checked); that Cloudflare uploads it was not checkable offline.

## Content-Security-Policy (production)

The real policy lives in [`public/_headers`](../public/_headers) (served by Cloudflare for every page) and is described in [deploy-cloudflare.md](deploy-cloudflare.md). In short: only our own scripts, the Google and Apple sign-in scripts, API calls to `https://api.kursbul.app`, no inline scripts, no framing (`frame-ancestors 'none'`). If Google or Apple sign-in breaks after a change, check the browser console for CSP errors first.

