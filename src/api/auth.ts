import { LIST_SIZE } from '@/pageSize'
import { DEVICE_LABEL } from '@/constants'
import { api, apiBlob } from './client'
import type {
  Account,
  AppleSignInRequest,
  AuthResponse,
  ChangePasswordRequest,
  DeleteAccountRequest,
  EmailChangeRequest,
  Identity,
  LinkAppleRequest,
  LoginResponse,
  RegisterRequest,
  SocialCompleteRequest,
  SessionInfo,
  SocialSignInResponse,
  UpdateProfileRequest,
  BranchInterest,
  Paged,
  SavedCourse,
} from './types'

const enc = encodeURIComponent

export const authApi = {
  register: (body: RegisterRequest) =>
    api('/api/v1/auth/register', { method: 'POST', body, auth: false }),
  login: (email: string, password: string) =>
    api<LoginResponse>('/api/v1/auth/login', { method: 'POST', body: { email, password, deviceLabel: DEVICE_LABEL }, auth: false }),
  refresh: (refreshToken: string) =>
    api<AuthResponse>('/api/v1/auth/refresh', { method: 'POST', body: { refreshToken, deviceLabel: DEVICE_LABEL }, auth: false }),
  logout: (refreshToken: string) =>
    api('/api/v1/auth/logout', { method: 'POST', body: { refreshToken } }),
  requestPasswordReset: (email: string) =>
    api('/api/v1/auth/password-reset/request', { method: 'POST', body: { email }, auth: false }),
  confirmPasswordReset: (email: string, code: string, newPassword: string) =>
    api('/api/v1/auth/password-reset/confirm', {
      method: 'POST',
      body: { email, code, newPassword },
      auth: false,
    }),
  google: (idToken: string) =>
    api<SocialSignInResponse>('/api/v1/auth/google', { method: 'POST', body: { idToken, deviceLabel: DEVICE_LABEL }, auth: false }),
  apple: (body: AppleSignInRequest) =>
    api<SocialSignInResponse>('/api/v1/auth/apple', { method: 'POST', body: { ...body, deviceLabel: DEVICE_LABEL }, auth: false }),
  socialComplete: (body: SocialCompleteRequest) =>
    api<SocialSignInResponse>('/api/v1/auth/social/complete', {
      method: 'POST',
      body: { ...body, deviceLabel: DEVICE_LABEL },
      auth: false,
    }),
}

export const accountApi = {
  get: (accountId: string) => api<Account>(`/api/v1/accounts/${enc(accountId)}`),
  confirmEmail: (accountId: string, code: string) =>
    api(`/api/v1/accounts/${enc(accountId)}/email-verification/confirm`, { method: 'POST', body: { code } }),
  resendEmailCode: (accountId: string) =>
    api(`/api/v1/accounts/${enc(accountId)}/email-verification/resend`, { method: 'POST' }),
  /** Accepts the current terms and privacy notice (204). 409 LEGAL_VERSION_OUTDATED when a version is not the current one. */
  acceptLegal: (accountId: string, body: { termsVersion: string; privacyVersion: string }) =>
    api(`/api/v1/accounts/${enc(accountId)}/consents`, { method: 'POST', body }),
  updateProfile: (accountId: string, body: UpdateProfileRequest) =>
    api<Account>(`/api/v1/accounts/${enc(accountId)}/profile`, { method: 'PUT', body }),

  /** Branch interests (doc 17), USER accounts only (a manager gets 403 INTERESTS_FOR_USERS_ONLY). */
  branchInterests: (accountId: string) => api<BranchInterest[]>(`/api/v1/accounts/${enc(accountId)}/branch-interests`),
  /** Replaces the whole set (an empty list clears it; at most 20 branches, no sub-branches). Answers with the new list. */
  setBranchInterests: (accountId: string, branchIds: number[]) =>
    api<BranchInterest[]>(`/api/v1/accounts/${enc(accountId)}/branch-interests`, { method: 'PUT', body: { branchIds } }),

  /** Saved courses (doc 17), self only. The ids are the courses that are public now, for the hearts on search results. */
  savedCourseIds: (accountId: string) => api<{ courseIds: string[] }>(`/api/v1/accounts/${enc(accountId)}/saved-courses/ids`),
  /** Newest saved first. `page` is 1-based, as the address shows it. A course that is not public now is not in the list. */
  savedCourses: (accountId: string, page = 1, size = LIST_SIZE) =>
    api<Paged<SavedCourse>>(`/api/v1/accounts/${enc(accountId)}/saved-courses?page=${Math.max(0, page - 1)}&size=${size}`),
  /** 204, idempotent. 409 SAVED_COURSES_LIMIT after 500; 404 COURSE_NOT_FOUND for a course that is not public. */
  saveCourse: (accountId: string, courseId: string) =>
    api(`/api/v1/accounts/${enc(accountId)}/saved-courses/${enc(courseId)}`, { method: 'PUT' }),
  /** 204, idempotent (also for a course that was not saved). */
  unsaveCourse: (accountId: string, courseId: string) =>
    api(`/api/v1/accounts/${enc(accountId)}/saved-courses/${enc(courseId)}`, { method: 'DELETE' }),

  /** 204. The API ends every session (this one too): the caller clears the session. */
  changePassword: (accountId: string, body: ChangePasswordRequest) =>
    api(`/api/v1/accounts/${enc(accountId)}/password`, { method: 'PUT', body }),

  /** Email change, step 0 (accounts without a password only): a code goes to the CURRENT address. 202. */
  sendEmailChangeCode: (accountId: string) =>
    api(`/api/v1/accounts/${enc(accountId)}/email-change/code`, { method: 'POST' }),
  /** Step 1: re-authenticate; a code goes to the NEW address. 202, the same answer for a taken address. */
  requestEmailChange: (accountId: string, body: EmailChangeRequest) =>
    api(`/api/v1/accounts/${enc(accountId)}/email-change`, { method: 'POST', body }),
  /** Step 2: the code from the new address. 204; every other session ends. */
  confirmEmailChange: (accountId: string, code: string) =>
    api(`/api/v1/accounts/${enc(accountId)}/email-change/confirm`, { method: 'POST', body: { code } }),

  sessions: (accountId: string) => api<SessionInfo[]>(`/api/v1/accounts/${enc(accountId)}/sessions`),
  endSession: (accountId: string, sessionId: string) =>
    api(`/api/v1/accounts/${enc(accountId)}/sessions/${enc(sessionId)}`, { method: 'DELETE' }),
  revokeAllSessions: (accountId: string) =>
    api(`/api/v1/accounts/${enc(accountId)}/sessions/revoke-all`, { method: 'POST' }),

  identities: (accountId: string) => api<Identity[]>(`/api/v1/accounts/${enc(accountId)}/identities`),
  linkGoogle: (accountId: string, idToken: string) =>
    api<Identity>(`/api/v1/accounts/${enc(accountId)}/identities/google`, { method: 'POST', body: { idToken } }),
  linkApple: (accountId: string, body: LinkAppleRequest) =>
    api<Identity>(`/api/v1/accounts/${enc(accountId)}/identities/apple`, { method: 'POST', body }),
  unlinkIdentity: (accountId: string, identityId: string) =>
    api(`/api/v1/accounts/${enc(accountId)}/identities/${enc(identityId)}`, { method: 'DELETE' }),

  /** Accounts without a password only (409 PASSWORD_REAUTH_REQUIRED otherwise). 202. */
  sendDeletionCode: (accountId: string) =>
    api(`/api/v1/accounts/${enc(accountId)}/deletion-code`, { method: 'POST' }),
  deleteAccount: (accountId: string, body: DeleteAccountRequest) =>
    api(`/api/v1/accounts/${enc(accountId)}`, { method: 'DELETE', body }),

  /** "Download my data": the JSON file as a Blob (max 5 a day). */
  exportData: (accountId: string) => apiBlob(`/api/v1/accounts/${enc(accountId)}/data-export`),
}
