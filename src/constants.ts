/**
 * Versions of the legal texts the person accepts at sign-up. The API stores them as given
 * (max 20 characters). Change them here only, when the texts change.
 */
export const TERMS_VERSION = '2026-12-01'
export const PRIVACY_VERSION = '2026-12-01'

/** The one wide breakpoint in px (tokens.css: `min-width: 960px`); CSS cannot read a custom property in @media, so script that needs it (matchMedia) reads it here. src/styles/tokens.test.ts keeps both in step. */
export const BREAKPOINT_WIDE = 960

export const PASSWORD_MIN = 10
export const PASSWORD_MAX = 128

export const RESEND_COOLDOWN_SECONDS = 60

/** Apple Sign in only works on a registered domain, never on localhost. */
export const APPLE_ALLOWED_HOST = 'kursbul.app'

export const SUPPORT_EMAIL = 'support@kursbul.app'

/** The apps in the stores. Empty until an app is published: its button on the home page is then not a link (HomeApps.vue). */
export const APP_STORE_URL: string = ''
export const GOOGLE_PLAY_URL: string = ''

/** Coarse label the API shows in the session list (no user agent is parsed, no IP is stored). */
export const DEVICE_LABEL = 'Web'

/** The phone breakpoint in px (tokens.css: `max-width: 599px`); script that needs it (matchMedia) reads it here. src/styles/tokens.test.ts keeps both in step. */
export const BREAKPOINT_PHONE = 599
