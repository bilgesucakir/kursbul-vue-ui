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
  birthDate: string
  status: string
  hasPassword: boolean
  createdAt: string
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
