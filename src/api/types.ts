export type AccountType = 'USER' | 'PROVIDER_MANAGER'

export interface AuthResponse {
  accessToken: string
  refreshToken: string
  /** Seconds. */
  accessTokenExpiresIn: number
  accountId: string
  emailVerified: boolean
}

export interface RegisterRequest {
  email: string
  password: string
  firstName: string
  lastName: string
  birthDate: string
  accountType: AccountType
  acceptedTermsVersion: string
  acceptedPrivacyVersion: string
}

export type SocialSignInResponse =
  | ({ result: 'SESSION' } & AuthResponse)
  | {
      result: 'SIGNUP_REQUIRED'
      signupToken: string
      email: string
      firstName: string | null
      lastName: string | null
    }

export interface SocialCompleteRequest {
  signupToken: string
  birthDate: string
  accountType: AccountType
  acceptedTermsVersion: string
  acceptedPrivacyVersion: string
  firstName: string
  lastName: string
}

export interface AppleSignInRequest {
  identityToken: string
  rawNonce: string
  authorizationCode?: string
  firstName?: string
  lastName?: string
}

export interface Account {
  id: string
  accountType: AccountType | 'ADMIN'
  email: string
  emailVerified: boolean
  firstName: string
  lastName: string
  /** E.164 (+905...), or null when not set. */
  phone: string | null
  birthDate: string
  status: string
  hasPassword: boolean
  homeCityId: number | null
  homeDistrictId: number | null
  homeNeighborhoodId: number | null
  /** Language of the emails the account gets. */
  language: 'TR' | 'EN'
  createdAt: string
}

/** PUT /profile is a full replace: what is left out is cleared (phone, home location). */
export interface UpdateProfileRequest {
  firstName: string
  lastName: string
  phone?: string | null
  homeCityId?: number | null
  homeDistrictId?: number | null
  homeNeighborhoodId?: number | null
  /** Left out keeps the current language. */
  language?: 'TR' | 'EN'
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
}

/** Email change step 2: `currentPassword` for accounts with a password, `code` (sent to the current address) for those without. */
export interface EmailChangeRequest {
  newEmail: string
  currentPassword?: string
  code?: string
}

export interface SessionInfo {
  id: string
  createdAt: string
  lastUsedAt: string
  deviceLabel: string | null
  current: boolean
}

export type IdentityMethod = 'EMAIL_PASSWORD' | 'GOOGLE' | 'APPLE'

export interface Identity {
  id: string
  method: IdentityMethod
  providerEmail: string | null
  createdAt: string
  lastUsedAt: string | null
}

export interface LinkAppleRequest {
  identityToken: string
  rawNonce: string
  authorizationCode?: string
}

/** Re-authentication for deletion: the password, or the DELETE_ACCOUNT code for accounts without a password. */
export interface DeleteAccountRequest {
  password?: string
  code?: string
}

/** The part of a provider the shell needs (the full answer has many more fields). */
export interface ProviderSummary {
  id: string
  name: string
}

export interface LegalText {
  version: string
  urlTr: string
  urlEn: string
}

export interface LegalVersions {
  terms: LegalText
  privacy: LegalText
  healthConsent: LegalText
  guardian: LegalText
  cookies: LegalText
}
