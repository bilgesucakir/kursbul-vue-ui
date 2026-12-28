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

/** An admin with two-factor on gets this instead of a session, from login, Google and Apple (API doc 13). The token is held in memory only. */
export interface TwoFactorChallenge {
  result: 'TWO_FACTOR_REQUIRED'
  challengeToken: string
  /** Seconds (5 minutes). */
  challengeExpiresIn: number
}

/** Answer of POST /auth/login: a session (result is SESSION) or a two-factor challenge. */
export type LoginResponse = ({ result?: 'SESSION' } & AuthResponse) | TwoFactorChallenge

export type SocialSignInResponse =
  | TwoFactorChallenge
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
  /** The terms or the privacy notice have a newer version than the account accepted: they must be accepted first. */
  legalUpdateRequired?: boolean
  createdAt: string
}

/** One interest of a USER account (doc 17 "Branch interests"). `type` is the course type. */
export interface BranchInterest {
  id: number
  slug: string
  nameTr: string
  nameEn: string
  type: CourseType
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

export type ProviderType = 'CLUB' | 'SCHOOL' | 'MUNICIPALITY' | 'INDIVIDUAL'
export type ProviderRole = 'OWNER' | 'STAFF'
export type DisabilityApproach = 'INCLUSIVE' | 'DISABILITY_SPECIFIC' | 'BOTH'
export type DisabilityType = 'PHYSICAL' | 'VISUAL' | 'HEARING' | 'INTELLECTUAL' | 'AUTISM_SPECTRUM' | 'OTHER'

/** The part of a provider the shell needs (the full answer has many more fields). */
export interface ProviderSummary {
  id: string
  name: string
  /** The caller's own role; null for an admin who is not a member. */
  myRole?: ProviderRole | null
  /** The full answer has it; the side menu shows it next to the name. */
  logo?: ImageResponse | null
}

export interface ImageResponse {
  id: string
  width: number
  height: number
  urls: { small: string; medium: string; large: string }
}

export interface KeyPerson {
  id?: string
  name: string
  title: string | null
  phone: string | null
  email: string | null
}

export type WeekdayName = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY'

/** One day of the working hours (doc 15): an open day has both times ("HH:mm"), a closed day has none. */
export interface WorkingHoursDay {
  day: WeekdayName
  open: boolean
  opensAt: string | null
  closesAt: string | null
}

/** The seven days, Monday to Sunday, and whether the kurum is closed on public holidays (doc 15 "Working hours"). */
export interface WorkingHours {
  days: WorkingHoursDay[]
  publicHolidaysClosed: boolean
}

/** Doc 15 `ProviderResponse`. */
export interface Provider {
  id: string
  version: number
  active: boolean
  monthlySummaryEmail: boolean
  providerType: ProviderType
  name: string
  description: string | null
  phone: string | null
  email: string | null
  website: string | null
  socialLinks: Record<string, string>
  /** Null until the kurum adds hours. */
  workingHours: WorkingHours | null
  /** The optional note next to the hours ("Ek not"). */
  workingHoursText: string | null
  ageMin: number | null
  ageMax: number | null
  activitiesText: string | null
  activeAthleteCount: number | null
  worksWithDisabilities: boolean | null
  disabilityApproach: DisabilityApproach | null
  disabilityTypes: DisabilityType[]
  disabilityOtherText: string | null
  staffExperienceText: string | null
  disabilityNotes: string | null
  keyPeople: KeyPerson[]
  planCode: string
  logo: ImageResponse | null
  myRole: ProviderRole | null
  completeness: { complete: boolean; missing: string[] }
  createdAt: string
  updatedAt: string
}

/** Doc 15 `ProviderRequest`: create and update (a full replace; `version` only on update). */
export interface ProviderRequest {
  version?: number
  providerType: ProviderType
  name: string
  description?: string | null
  phone?: string | null
  email?: string | null
  website?: string | null
  socialLinks?: Record<string, string>
  /** Left out or null keeps the stored hours (the owner's update cannot clear them). */
  workingHours?: WorkingHours | null
  workingHoursText?: string | null
  ageMin?: number | null
  ageMax?: number | null
  activitiesText?: string | null
  activeAthleteCount?: number | null
  worksWithDisabilities?: boolean | null
  disabilityApproach?: DisabilityApproach | null
  disabilityTypes?: DisabilityType[]
  disabilityOtherText?: string | null
  staffExperienceText?: string | null
  disabilityNotes?: string | null
  keyPeople?: { name: string; title?: string | null; phone?: string | null; email?: string | null }[]
  /** Left out keeps the value; only an owner may change it (STAFF: 403 OWNER_ONLY). */
  monthlySummaryEmail?: boolean
}

export interface ServiceArea {
  districtId: number
  districtName: string
  cityId: number
  cityName: string
}

export interface Member {
  accountId: string
  firstName: string
  lastName: string
  email: string
  role: ProviderRole
  joinedAt: string
}

export interface Invitation {
  id: string
  email: string
  role: ProviderRole
  expiresAt: string
  createdAt: string
}

export type AccessibilityFeature =
  | 'STEP_FREE_ACCESS'
  | 'LIFT_OR_SINGLE_FLOOR'
  | 'ACCESSIBLE_TOILET'
  | 'ACCESSIBLE_CHANGING_ROOM'
  | 'ACCESSIBLE_PARKING'

export type TransitMode = 'METRO' | 'BUS' | 'TRAM' | 'FERRY' | 'TRAIN' | 'OTHER'
export type Wheelchair = 'YES' | 'NO' | 'UNKNOWN'

export interface TransitStop {
  id: string
  stopName: string
  mode: TransitMode
  lineRefs: string[]
  distanceM: number | null
  wheelchair: Wheelchair
  source: 'MANUAL' | 'OSM' | 'GTFS'
  confirmedByProvider: boolean
}

export interface TransitStopRequest {
  stopName: string
  mode: TransitMode
  lineRefs: string[]
  distanceM: number | null
  wheelchair: Wheelchair
  source: 'MANUAL' | 'OSM'
}

/** Doc 15 `LocationResponse`. */
export interface ProviderLocation {
  id: string
  version: number
  label: string | null
  addressLine: string | null
  showExactAddress: boolean
  districtId: number
  districtName: string
  cityId: number
  cityName: string
  neighborhoodId: number | null
  neighborhoodName: string | null
  latitude: number | null
  longitude: number | null
  hasCoordinates: boolean
  primary: boolean
  accessibility: Partial<Record<AccessibilityFeature, boolean>>
  otherAccessibilityText: string | null
  transitStops: TransitStop[]
  photos: ImageResponse[]
  createdAt: string
  updatedAt: string
}

/** Doc 15 `LocationRequest` (create and update; a full replace, `version` on update). */
export interface LocationRequest {
  version?: number
  label?: string | null
  addressLine?: string | null
  districtId: number
  neighborhoodId: number
  latitude?: number | null
  longitude?: number | null
  showExactAddress: boolean
  primary: boolean
  accessibility: Record<AccessibilityFeature, boolean>
  otherAccessibilityText?: string | null
}

export interface GeocodeCandidate {
  lat: number
  lng: number
  label: string
  precision: 'HOUSE' | 'STREET' | 'NEIGHBORHOOD' | 'DISTRICT'
}

export interface GeocodeResult {
  candidates: GeocodeCandidate[]
  attribution: string
}

/** API doc 27 (V38): the free month is no state of its own, it is `freeTrial` on an ACTIVE membership of a plan. */
export type MembershipState = 'ACTIVE' | 'GRACE' | 'NONE'

export interface Entitlement {
  key: string
  enabled: boolean
  limit: number | null
  used: number | null
}

/** Doc 27 `GET /providers/{id}/membership`. */
export interface Membership {
  state: MembershipState
  planCode: string
  /** The running period is the plan's free month (the store's free trial); it ends at `expiresAt`. Başlangıç or Pro, each with or without it. */
  freeTrial: boolean
  expiresAt: string | null
  source: 'APP_STORE' | 'GOOGLE_PLAY' | null
  autoRenew: boolean | null
  purchasedByYou: boolean
  entitlements: Entitlement[]
  enforce: boolean
  purchaseHint: string
}

/** Re-authentication for deleting a provider: the password, or the 6-digit code from `deletion-code`. */
export interface DeleteProviderRequest {
  password?: string
  code?: string
}

export interface City {
  id: number
  slug: string
  name: string
  plateCode: number
}

export interface District {
  id: number
  slug: string
  name: string
  centroid: { lat: number; lon: number } | null
}

export interface Neighborhood {
  id: number
  slug: string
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

// ---- Courses (API doc 16) and the reference lists they use (doc 14) ----

export type CourseType = 'SPORTS' | 'ART' | 'MUSIC' | 'CRAFTS_HOBBIES' | 'EDUCATION'
export type CourseStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
export type LessonFormat = 'ONE_TO_ONE' | 'GROUP'
export type LocationMode = 'VENUE' | 'CLIENT_HOME' | 'OUTDOORS' | 'ONLINE' | 'TO_BE_AGREED'
export type CourseGender = 'ALL' | 'MALE' | 'FEMALE'
export type CourseLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
export type CourseDisabilityApproach = 'STANDARD' | 'INCLUSIVE' | 'DISABILITY_SPECIFIC'
export type PeriodType = 'ALL_YEAR' | 'SEASONAL' | 'FIXED_DURATION'
export type BillingPeriod = 'ONE_TIME' | 'MONTHLY' | 'PER_TERM' | 'YEARLY' | 'PER_SESSION'
export type DiscountType = 'PERCENT' | 'AMOUNT'
export type CourseSort = 'NEWEST' | 'OLDEST' | 'NAME_ASC' | 'NAME_DESC'

export interface NamedRef {
  id: number
  slug: string
  nameTr: string
  nameEn: string
}

/** `dayOfWeek` 1 (Monday) to 7; times "HH:mm" (the API may answer "HH:mm:ss"). */
export interface ScheduleSlot {
  dayOfWeek: number
  startTime: string
  endTime: string
}

/** One row of the list (`CourseSummaryResponse`). It has no admin hold fields (see the TODO in CoursesView). */
export interface CourseSummary {
  id: string
  version: number
  status: CourseStatus
  type: CourseType
  lessonFormat: LessonFormat
  name: string
  branch: NamedRef | null
  customBranchName: string | null
  locationMode: LocationMode
  ageMin: number | null
  ageMax: number | null
  gradeMin: number | null
  gradeMax: number | null
  allGradeLevels: boolean
  free: boolean
  priceAmount: number | null
  currency: string | null
  billingPeriod: BillingPeriod | null
  discountedPriceAmount: number | null
  hasActiveDiscount: boolean
  acceptingApplications: boolean
  /** Kursbul stopped this course (an admin hold); the note is the admin's short reason, or null. */
  onAdminHold: boolean
  adminHoldNote: string | null
  /** Applications nobody of the kurum has opened yet. */
  newApplicationCount: number
  /** Joins (Davet kodu) waiting for an answer; overdue ones are not counted. */
  pendingJoinCount: number
  publishedAt: string | null
  updatedAt: string
}

/** `GET /providers/{id}/courses/counts`: every status is present (0 when none), `total` is their sum. */
export interface CourseCounts {
  total: number
  byStatus: Record<CourseStatus, number>
}

export interface CoursePage {
  items: CourseSummary[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

/** `CourseResponse`. */
export interface Course {
  id: string
  version: number
  providerId: string
  status: CourseStatus
  type: CourseType
  lessonFormat: LessonFormat
  name: string
  description: string | null
  branch: NamedRef | null
  customBranchName: string | null
  subBranches: NamedRef[]
  para: boolean
  locationMode: LocationMode
  locationId: string | null
  gender: CourseGender
  ageMin: number | null
  ageMax: number | null
  gradeMin: number | null
  gradeMax: number | null
  allGradeLevels: boolean
  level: CourseLevel | null
  tryoutRequired: boolean
  freeTrial: boolean
  disabilityApproach: CourseDisabilityApproach
  disabilityTypes: DisabilityType[]
  disabilityOtherText: string | null
  adaptationsText: string | null
  companionAllowed: boolean | null
  healthWarnings: string | null
  healthReportRequired: boolean
  periodType: PeriodType
  startDate: string | null
  endDate: string | null
  scheduleSlots: ScheduleSlot[]
  sessionsPerWeek: number
  hoursPerWeek: number
  free: boolean
  priceAmount: number | null
  currency: string | null
  billingPeriod: BillingPeriod | null
  priceNotes: string | null
  discountType: DiscountType | null
  discountValue: number | null
  discountEndsAt: string | null
  discountedPriceAmount: number | null
  hasActiveDiscount: boolean
  equipmentNeeded: boolean
  equipmentProvided: boolean
  equipmentBuy: boolean
  equipmentRent: boolean
  equipmentDescription: string | null
  equipmentCostNote: string | null
  hasOtherFees: boolean
  otherFees: string[]
  capacity: number | null
  acceptingApplications: boolean
  instructorCount: number | null
  instructorNames: string | null
  onAdminHold: boolean
  adminHoldNote: string | null
  publishedAt: string | null
  createdAt: string
  updatedAt: string
}

/** `CourseRequest` (create and update; a full replace, `version` on update only). */
export interface CourseRequest {
  version?: number
  type: CourseType
  lessonFormat: LessonFormat
  name: string
  description: string | null
  branchId: number | null
  customBranchName: string | null
  subBranchIds: number[]
  para: boolean
  locationMode: LocationMode
  locationId: string | null
  gender: CourseGender
  ageMin: number | null
  ageMax: number | null
  gradeMin: number | null
  gradeMax: number | null
  allGradeLevels: boolean
  level: CourseLevel | null
  tryoutRequired: boolean
  freeTrial: boolean
  disabilityApproach: CourseDisabilityApproach
  disabilityTypes: DisabilityType[]
  disabilityOtherText: string | null
  adaptationsText: string | null
  companionAllowed: boolean
  healthWarnings: string | null
  healthReportRequired: boolean
  periodType: PeriodType
  startDate: string | null
  endDate: string | null
  scheduleSlots: ScheduleSlot[]
  free: boolean
  priceAmount: number | null
  currency: 'TRY'
  billingPeriod: BillingPeriod | null
  priceNotes: string | null
  discountType: DiscountType | null
  discountValue: number | null
  discountEndsAt: string | null
  equipmentNeeded: boolean
  equipmentProvided: boolean
  equipmentBuy: boolean
  equipmentRent: boolean
  equipmentDescription: string | null
  equipmentCostNote: string | null
  hasOtherFees: boolean
  otherFees: string[]
  capacity: number | null
  instructorCount: number | null
  instructorNames: string | null
}

export interface BranchCategory {
  id: number
  slug: string
  type: CourseType
  nameTr: string
  nameEn: string
  sortOrder: number
}

export interface SubBranch {
  id: number
  slug: string
  nameTr: string
  nameEn: string
}

export interface Branch {
  id: number
  slug: string
  categoryId: number
  type: CourseType
  nameTr: string
  nameEn: string
  featured: boolean
  subBranches: SubBranch[]
}

// ---- Students, enrolments and course join codes (API docs 30 and 31) ----

export type Gender = 'MALE' | 'FEMALE'
export type GuardianRelationship = 'MOTHER' | 'FATHER' | 'LEGAL_GUARDIAN'
export type StudentStatus = 'ACTIVE' | 'PASSIVE'
/** Where a student or an enrolment came from. `appliedViaApp` is true only for APPLICATION. */
export type StudentSource = 'APPLICATION' | 'MANUAL' | 'JOIN_CODE'
export type StudentSort = 'NAME_ASC' | 'NAME_DESC' | 'NEWEST' | 'AGE_ASC' | 'AGE_DESC' | 'COURSE_ASC' | 'COURSE_DESC'
export type CourseJoinStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN' | 'EXPIRED'

/** The shape every paged answer of the API shares. */
export interface Paged<T> {
  items: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface CourseRef {
  id: string
  name: string
}

/** One row of the student list (`StudentSummaryResponse`). */
export interface StudentSummary {
  id: string
  firstName: string
  lastName: string
  /** "yyyy-MM-dd". */
  birthDate: string
  age: number
  status: StudentStatus
  source: StudentSource
  appliedViaApp: boolean
  /** A linked app account exists (never which one). */
  linkedToAccount: boolean
  openCourses: CourseRef[]
  createdAt: string
}

/** `EnrolmentResponse`. Dates are "yyyy-MM-dd"; `personalAmount` is null when the course price applies. */
export interface Enrolment {
  id: string
  courseId: string
  courseName: string
  startDate: string
  endDate: string | null
  open: boolean
  source: StudentSource
  /** Set when an application opened it: such an enrolment is ended by the application (409 ENROLMENT_FROM_APPLICATION). */
  applicationId: string | null
  firstDuesPeriodStart: string | null
  personalAmount: number | null
  createdAt: string
  /** The course's current price, as in the course list: the student page needs no course list for it. */
  courseFree: boolean
  coursePriceAmount: number | null
  courseCurrency: string | null
  /** Null for a free course. */
  courseBillingPeriod: BillingPeriod | null
  courseDiscountedPriceAmount: number | null
  courseHasActiveDiscount: boolean
}

/** `GET /providers/{id}/students/counts`: the numbers of the status tabs, with the same filters as the list. */
export interface StudentCounts {
  total: number
  byStatus: Record<StudentStatus, number>
}

/** `/providers/{id}/students/{studentId}/attendance` and the course summary: marks, not yoklamas. */
export interface AttendanceCounts {
  sessionCount: number
  presentCount: number
  absentCount: number
}

export interface StudentAttendanceItem {
  sessionId: string
  courseId: string
  courseName: string
  heldAt: string
  heldDate: string
  heldTime: string
  present: boolean
  note: string | null
}

export interface StudentAttendancePage {
  summary: AttendanceCounts
  items: StudentAttendanceItem[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

/** `StudentResponse`. */
export interface Student {
  id: string
  version: number
  firstName: string
  lastName: string
  birthDate: string
  age: number
  gender: Gender | null
  schoolGrade: number | null
  guardianFirstName: string | null
  guardianLastName: string | null
  guardianPhone: string | null
  guardianEmail: string | null
  guardianRelationship: GuardianRelationship | null
  studentPhone: string | null
  studentEmail: string | null
  note: string | null
  status: StudentStatus
  appliedViaApp: boolean
  source: StudentSource
  linkedToAccount: boolean
  enrolments: Enrolment[]
  createdAt: string
  updatedAt: string
}

/** The editable fields of a student (`StudentCreateRequest` / `StudentUpdateRequest`). No health data. Empty values are sent as null. */
export interface StudentFields {
  firstName: string
  lastName: string
  birthDate: string
  gender: Gender | null
  schoolGrade: number | null
  guardianFirstName: string | null
  guardianLastName: string | null
  guardianPhone: string | null
  guardianEmail: string | null
  guardianRelationship: GuardianRelationship | null
  studentPhone: string | null
  studentEmail: string | null
  note: string | null
}

export interface StudentCreateRequest extends StudentFields {
  /** At most 20, all or nothing, each with its own start date, first aidat period and kept discount (400 DUPLICATE_COURSE, TOO_MANY_COURSES). */
  courses?: EnrolRequest[]
}

export interface StudentUpdateRequest extends StudentFields {
  version: number
}

export interface EnrolRequest {
  courseId: string
  startDate?: string
  firstDuesPeriodStart?: string | null
  keepDiscountedPrice?: boolean
}

/** A full replace: `null` clears the first dues period and the personal amount. */
export interface EnrolmentUpdateRequest {
  startDate: string
  firstDuesPeriodStart: string | null
  personalAmount: number | null
}

/** `GET /providers/{id}/courses/{courseId}/join-code`. `usable` = enabled and not past its end date. */
export interface JoinCode {
  code: string
  expiresAt: string
  enabled: boolean
  usable: boolean
  createdAt: string
  updatedAt: string
}

export interface JoinCodeRequest {
  /** An instant (ISO 8601): required, in the future, at most 180 days ahead. */
  expiresAt: string
  enabled?: boolean
}

export type JoinMatchReason = 'NAME_AND_BIRTH_DATE' | 'GUARDIAN_PHONE' | 'ACCOUNT_EMAIL'

export interface JoinSuggestedMatch {
  studentId: string
  firstName: string
  lastName: string
  birthDate: string
  status: StudentStatus
  matchedBy: JoinMatchReason[]
  linkedToAccount: boolean
  /** False for a student linked to another account or a PASSIVE one. */
  matchable: boolean
}

export interface JoinGuardian {
  firstName: string | null
  lastName: string | null
  phone: string | null
  relationship: GuardianRelationship | null
}

/** `ProviderCourseJoinResponse`. `requesterName` is the profile name of the account, never an email. */
export interface CourseJoin {
  id: string
  courseId: string
  courseName: string
  status: CourseJoinStatus
  requesterName: string
  studentFirstName: string
  studentLastName: string
  studentBirthDate: string
  studentAge: number
  studentGender: Gender | null
  studentGrade: number | null
  guardian: JoinGuardian | null
  studentId: string | null
  rejectReason: string | null
  createdAt: string
  decidedAt: string | null
  /** The end of the 30 days of a PENDING join (the API computes it), else null. */
  expiresAt: string | null
  suggestedMatches: JoinSuggestedMatch[]
}

export interface AcceptJoinRequest {
  studentId?: string
  keepDiscountedPrice?: boolean
}

// ---- Yoklama, attendance (API doc 32) ----

/** One student on the roster of a day (`GET /roster`). */
export interface RosterStudent {
  id: string
  firstName: string
  lastName: string
  passive: boolean
}

export interface Roster {
  /** The Turkish day the roster is for ("2026-03-10"). */
  date: string
  students: RosterStudent[]
}

/** One row of the list. `heldAt` is the UTC instant; `heldDate` and `heldTime` are the same moment on the Turkish clock. */
export interface AttendanceSummary {
  id: string
  courseId: string
  heldAt: string
  /** "2026-03-10" */
  heldDate: string
  /** "15:30:15" */
  heldTime: string
  presentCount: number
  absentCount: number
  /** Only with the `studentId` filter: whether that student was present; null without it. */
  studentPresent?: boolean | null
  /** Null when that account has been deleted. */
  createdByName: string | null
  updatedByName: string | null
  createdAt: string
  updatedAt: string
}

export interface AttendanceEntry {
  studentId: string
  firstName: string
  lastName: string
  passive: boolean
  present: boolean
  note: string | null
}

export interface AttendanceSession extends AttendanceSummary {
  version: number
  entries: AttendanceEntry[]
}

export interface AttendanceEntryRequest {
  studentId: string
  present: boolean
  note?: string
}

export interface AttendanceCreateRequest {
  heldAt: string
  entries: AttendanceEntryRequest[]
}

export interface AttendanceUpdateRequest extends AttendanceCreateRequest {
  version: number
}

// ---- Aidat (API doc 33) ----

export type DuesStatus = 'RECORDED' | 'CANCELLED'

/** `DuesRecordResponse`. Kursbul only records: nothing here is a debt or a charge. Dates are "yyyy-MM-dd"; `periodStart` and `periodEnd` are null for ONE_TIME. */
export interface DuesRecord {
  id: string
  courseId: string
  courseName: string
  studentId: string
  firstName: string
  lastName: string
  version: number
  /** The billing period the record was made with (a later change of the course does not touch it). */
  billingPeriod: BillingPeriod
  periodStart: string | null
  periodEnd: string | null
  /** The label of a PER_TERM period ("Güz dönemi"). */
  periodLabel: string | null
  amount: number
  prefillAmount: number
  /** Computed by the server: the amount differs from the pre-fill. */
  differentAmountEntered: boolean
  paidOn: string
  /** Paid after the course's last payment day, or without one after the period ended. */
  paidLate: boolean | null
  note: string | null
  status: DuesStatus
  cancelReason: string | null
  cancelledAt: string | null
  /** The `*ByName` fields are null when that account has been deleted. */
  cancelledByName: string | null
  recordedByName: string | null
  updatedByName: string | null
  createdAt: string
  updatedAt: string
}

/** A student with no record for the chosen period (computed, never stored). */
export interface DuesNotRecorded {
  studentId: string
  firstName: string
  lastName: string
  passive: boolean
  enrolmentId: string
  periodStart: string | null
  periodEnd: string | null
  prefillAmount: number | null
  personalAmount: number | null
}

export interface DuesCourseView {
  courseId: string
  /** Null for a course that became free. */
  billingPeriod: BillingPeriod | null
  priceAmount: number | null
  currency: string | null
  /** The start of the period that was read. */
  reference: string | null
  records: DuesRecord[]
  notRecorded: DuesNotRecorded[]
  /** The course became free: only old records are listed (all of them, newest first), nothing can be recorded. */
  courseFree: boolean
  /** Cancelled records are not counted. */
  recordedCount: number
  recordedTotal: number
  /** The payment reminder of a monthly course (the same shape as the reminder endpoint). */
  reminder: DuesReminder
}

/** One period of a student: `start` is null for ONE_TIME, `paid` is null while no payment covers it. */
export interface DuesStudentPeriod {
  start: string | null
  end: string | null
  paid: { duesId: string; amount: number; paidOn: string; periodLabel: string | null } | null
}

export interface DuesStudent {
  studentId: string
  firstName: string
  lastName: string
  passive: boolean
  /** What a new payment is pre-filled with. */
  amount: number | null
  personalAmount: number | null
  /** Oldest first. */
  periods: DuesStudentPeriod[]
}

/** `GET /providers/{id}/courses/{courseId}/dues/students` (API doc 33 section 8c): the students with their own periods. */
export interface DuesStudentsView {
  courseId: string
  /** Null for a course that became free. */
  billingPeriod: BillingPeriod | null
  priceAmount: number | null
  currency: string | null
  /** The day of the server in Turkey: a period that starts later is a future one. */
  today: string
  courseFree: boolean
  reminder: DuesReminder
  paymentWindow: DuesWindow
  students: DuesStudent[]
}

/** The monthly payment period of a course: reminders go out on its first day and, for the unpaid, on its last day. */
/** The days in which the fee of a one-time course is expected, both included; nulls when none are set. */
export interface DuesWindow {
  enabled: boolean
  startDate: string | null
  endDate: string | null
}
export interface DuesWindowRequest {
  startDate: string
  endDate: string
}
export interface DuesReminder {
  enabled: boolean
  /** 1 to 31; null while the reminder is off. */
  startDay: number | null
  endDay: number | null
}

export interface DuesReminderRequest {
  startDay: number
  endDay: number
}

export interface DuesRecordRequest {
  studentId: string
  period?: string
  /** The last day of a term (PER_TERM). */
  periodEnd?: string
  periodLabel?: string
  amount?: number
  paidOn?: string
  note?: string
}

export interface DuesBulkRequest {
  studentIds: string[]
  period?: string
  periodLabel?: string
  paidOn?: string
  note?: string
}

export interface DuesBulkResult {
  records: DuesRecord[]
  skipped: { studentId: string; firstName: string; lastName: string; reason: string }[]
}

export interface DuesMultiPeriodRequest {
  studentId: string
  periods: string[]
  /** Parallel to `periods` (same length), PER_TERM courses only: the last days of the terms. */
  periodEnds?: (string | null)[]
  periodLabels?: (string | null)[]
  amount?: number
  paidOn?: string
  note?: string
}

export interface DuesCorrectRequest {
  version: number
  amount: number
  paidOn: string
  note?: string
}

export interface DuesCancelRequest {
  version: number
  reason: string
}

export interface DuesTotalsRow {
  billingPeriod: BillingPeriod
  periodStart: string | null
  count: number
  total: number
}

export interface DuesTotalsCourse {
  courseId: string
  courseName: string
  count: number
  total: number
}

export interface DuesTotals {
  from: string
  to: string
  currency: string
  rows: DuesTotalsRow[]
  totalCount: number
  totalAmount: number
  /** The counted records split per course, by course name; only courses with a counted record. */
  courses: DuesTotalsCourse[]
}

/** One student of a course with aidat (`GET /providers/{id}/dues/status`). A per-lesson student is overdue while a past lesson has no payment; a per-term student is overdue until a term is entered. */
export interface DuesStatusRow {
  courseId: string
  courseName: string
  billingPeriod: BillingPeriod
  studentId: string
  firstName: string
  lastName: string
  enrolmentId: string
  currentPeriodStart: string | null
  currentPeriodEnd: string | null
  lastPaidPeriodStart: string | null
  /** The last day of the latest recorded period; can lie after today; null when nothing is recorded and for ONE_TIME. */
  paidUntil: string | null
  lastPaidOn: string | null
  overdue: boolean | null
  /** The last payment day the kurum set (reminder days, or the payment dates of a one-time course); null when none is set. */
  dueOn: string | null
  /** Overdue and `dueOn` has passed. */
  late: boolean
  /** What a new record is pre-filled with: the personal amount, else the price of the course. */
  amount: number
  /** PER_SESSION only: how many past lessons have no payment, and the day of the first. */
  unpaidLessons?: number | null
  unpaidSince?: string | null
  /** Everything unpaid: `amount`, for lessons times `unpaidLessons`; null when nothing is. */
  openAmount?: number | null
}

/** The page of the paid-until view; the two sums are over every row with `overdue: true`, not only this page. */
export interface DuesStatusPage extends Paged<DuesStatusRow> {
  overdueStudentCount: number
  overdueAmount: number
  currency: string
}

export type DuesStatusSort = 'COURSE_ASC' | 'COURSE_DESC' | 'NAME_ASC' | 'NAME_DESC' | 'PAID_UNTIL_ASC' | 'PAID_UNTIL_DESC' | 'AMOUNT_ASC' | 'AMOUNT_DESC'

/** The list of payments (API doc 33 section 8b); `totalAmount` is over every match. */
export interface DuesRecordPage extends Paged<DuesRecord> {
  totalAmount: number
  currency: string
}

export type DuesRecordSort = 'PAID_ON_DESC' | 'PAID_ON_ASC' | 'AMOUNT_ASC' | 'AMOUNT_DESC' | 'NAME_ASC' | 'NAME_DESC'

export type EquipmentSort = 'NAME_ASC' | 'NAME_DESC' | 'TOTAL_DESC' | 'TOTAL_ASC'

// ---- Malzeme (equipment, API doc 34) ----

/** `EquipmentItemResponse`. Available = total minus the pieces still out on returnable open loans. */
export interface EquipmentItem {
  id: string
  name: string
  note: string | null
  totalQuantity: number
  outQuantity: number
  availableQuantity: number
  version: number
  createdAt: string
  updatedAt: string
}

/** A page of the equipment endpoints. The API doc lists no `totalPages`, so it may be missing: see `totalPagesOf` in src/panel/equipmentForm.ts. */
export interface EquipmentPage<T> {
  items: T[]
  page: number
  size: number
  totalElements: number
  totalPages?: number
}

export interface EquipmentCreateRequest {
  name: string
  /** 0 to 1 000 000. */
  quantity: number
  note?: string | null
}

export interface EquipmentUpdateRequest {
  version: number
  name: string
  note?: string | null
}

export interface EquipmentIncreaseRequest {
  /** 1 to 1 000 000. */
  quantity: number
  note?: string | null
}

/** The reasons a person may give by hand; PURCHASED, EXCEL_IMPORT, GIVEN_AWAY and LOST_ON_RETURN are written by the API. */
export type EquipmentAdjustReason = 'LOST' | 'DAMAGED' | 'COUNT_CORRECTION'
export type EquipmentReason = EquipmentAdjustReason | 'PURCHASED' | 'EXCEL_IMPORT' | 'GIVEN_AWAY' | 'LOST_ON_RETURN'

export interface EquipmentAdjustRequest {
  /** Signed; LOST and DAMAGED below 0, COUNT_CORRECTION either way but not 0. */
  delta: number
  reason: EquipmentAdjustReason
  note?: string | null
}

/** The answer of Adet artır and Sayımı düzelt. */
export interface EquipmentStockResult {
  oldTotal: number
  newTotal: number
  item: EquipmentItem
}

export type EquipmentLoanStatus = 'OPEN' | 'RETURNED' | 'GIVEN_AWAY'
export type EquipmentCondition = 'SAGLAM' | 'HASARLI' | 'KAYIP'

/** `EquipmentLoanResponse`. Dates are "yyyy-MM-dd". */
export interface EquipmentLoan {
  id: string
  itemId: string
  itemName: string
  studentId: string
  firstName: string
  lastName: string
  quantity: number
  returnable: boolean
  status: EquipmentLoanStatus
  givenOn: string
  expectedBackOn: string | null
  returnedQuantity: number
  outstandingQuantity: number
  lostQuantity: number
  damagedQuantity: number
  returnedOn: string | null
  returnCondition: EquipmentCondition | null
  overdue: boolean
  note: string | null
  recordedByName: string | null
  returnedByName: string | null
  createdAt: string
  updatedAt: string
}

export type EquipmentLoanSort =
  | 'GIVEN_DESC' | 'GIVEN_ASC' | 'EXPECTED_ASC' | 'EXPECTED_DESC' | 'ITEM_ASC' | 'ITEM_DESC' | 'STUDENT_ASC' | 'STUDENT_DESC' | 'QUANTITY_ASC' | 'QUANTITY_DESC'

export type EquipmentLoanFilter = 'ALL' | 'OPEN' | 'CLOSED'

export interface EquipmentGiveStudent {
  studentId: string
  quantity: number
}

export interface EquipmentGiveRequest {
  returnable: boolean
  /** Default today; not in the future. */
  givenOn?: string
  /** Only for returnable loans; not before `givenOn`. */
  expectedBackOn?: string
  note?: string | null
  /** 1 to 200 students, all or nothing. */
  students: EquipmentGiveStudent[]
}

export interface EquipmentGiveCourseRequest {
  courseId: string
  quantity: number
  returnable: boolean
  givenOn?: string
  expectedBackOn?: string
  note?: string | null
}

export interface EquipmentGiveResult {
  loans: EquipmentLoan[]
  item: EquipmentItem
}

export interface EquipmentReturnRequest {
  quantity: number
  condition: EquipmentCondition
  returnedOn?: string
}

export interface EquipmentReturnResult {
  loan: EquipmentLoan
  item: EquipmentItem
}

/**
 * One line of the history of an item, newest first. A LOAN entry carries the student and the loan fields, an ADJUSTMENT entry
 * the reason and the numbers; the fields of the other kind are absent.
 */
export interface EquipmentHistoryEntry {
  type: 'LOAN' | 'ADJUSTMENT'
  id: string
  at: string
  byName: string | null
  note: string | null
  // LOAN
  studentId?: string
  firstName?: string
  lastName?: string
  quantity?: number
  returnable?: boolean
  status?: EquipmentLoanStatus
  givenOn?: string
  expectedBackOn?: string | null
  returnedQuantity?: number
  lostQuantity?: number
  damagedQuantity?: number
  returnedOn?: string | null
  returnCondition?: EquipmentCondition | null
  // ADJUSTMENT
  reason?: EquipmentReason
  delta?: number
  totalAfter?: number
  adjustedOn?: string
  loanId?: string | null
}

/** `GET /students/{studentId}/equipment`: what the student holds now and the loans (open and closed). */
export interface StudentEquipment {
  heldNowQuantity: number
  loans: EquipmentPage<EquipmentLoan>
}

export type EquipmentImportRowStatus = 'NEW' | 'EXISTS' | 'ERROR'

export interface EquipmentImportRow {
  /** The line in the file; the heading line is 1. */
  line: number
  name: string | null
  quantity: number | null
  note: string | null
  status: EquipmentImportRowStatus
  itemId: string | null
  currentTotal: number | null
  newTotal: number | null
  /** All lines of rows merged into this one (duplicate names are summed), else null. */
  mergedLines: number[] | null
  errorCode: string | null
  /** Already in the language asked for with `lang`. */
  message: string | null
  skipped: boolean
}

export interface EquipmentImportSummary {
  newCount: number
  newItems: { line: number; name: string; quantity: number }[]
  increaseCount: number
  increases: { line: number; itemId: string; name: string; quantity: number; currentTotal: number; newTotal: number }[]
  skippedCount: number
  skipped: { line: number; name: string }[]
  errorCount: number
  errors: { line: number; errorCode: string; message: string }[]
  mergedCount: number
  merged: { name: string; lines: number[]; quantity: number }[]
  canConfirm: boolean
}

/** The answer of the check (and the `details.check` of 409 EQUIPMENT_STOCK_CHANGED). Nothing is saved by the check. */
export interface EquipmentImportCheck {
  checkToken: string
  rowCount: number
  rows: EquipmentImportRow[]
  summary: EquipmentImportSummary
}

export interface EquipmentImportConfirmRow {
  line: number
  name: string
  quantity: number
  note: string | null
  skip: boolean
}

export interface EquipmentImportConfirmRequest {
  checkToken: string
  /** Every row of the check that was not an ERROR, skipped ones included (1 to 500). */
  rows: EquipmentImportConfirmRow[]
}

export interface EquipmentImportResult {
  createdCount: number
  increasedCount: number
  skippedCount: number
  unchangedCount: number
  addedQuantity: number
}

// ---- Public search, course page, provider page, saved courses (API docs 18 and 17) ----

export type SearchSort = 'DISTANCE' | 'PRICE' | 'PRICE_DESC' | 'NEWEST' | 'OLDEST' | 'NAME_ASC' | 'NAME_DESC' | 'RELEVANCE'
/** The search's in person / online choice (API doc 18 `deliveryModes`): several may be sent. */
export type DeliveryMode = 'IN_PERSON' | 'ONLINE'
export type EquipmentFilter = 'NONE_NEEDED' | 'PROVIDED' | 'RENTAL'

/** Shown only when the venue shows its exact address; the point is null without a pin of its own. */
export interface ExactVenue {
  label: string | null
  addressLine: string | null
  latitude: number | null
  longitude: number | null
}

export interface CourseCardBadges {
  tryoutRequired: boolean
  freeTrial: boolean
  para: boolean
  inclusive: boolean
  disabilityApproach: CourseDisabilityApproach | null
  wheelchairAccessible: boolean
  healthWarning: boolean
}

/** Doc 18 `CourseCardResponse`: one result row. Empty values are null. */
export interface CourseCard {
  id: string
  name: string
  type: CourseType
  lessonFormat: LessonFormat
  provider: { id: string; name: string; type: ProviderType }
  branch: NamedRef | null
  customBranchName: string | null
  subBranches: NamedRef[]
  locationMode: LocationMode
  online: boolean
  cityName: string | null
  districtName: string | null
  neighborhoodName: string | null
  exactVenue: ExactVenue | null
  distanceKm: number | null
  ageMin: number | null
  ageMax: number | null
  gradeMin: number | null
  gradeMax: number | null
  allGradeLevels: boolean
  gender: CourseGender | null
  schedule: ScheduleSlot[]
  sessionsPerWeek: number
  hoursPerWeek: number
  free: boolean
  priceAmount: number | null
  currency: string | null
  billingPeriod: BillingPeriod | null
  monthlyPrice: number | null
  hasActiveDiscount: boolean
  discountType: DiscountType | null
  discountValue: number | null
  discountedPriceAmount: number | null
  /** yyyy-MM-dd */
  discountEndsAt: string | null
  periodType: PeriodType
  startDate: string | null
  endDate: string | null
  capacity: number | null
  acceptingApplications: boolean
  level: CourseLevel | null
  badges: CourseCardBadges
  publishedAt: string | null
  /** The small (320 px wide) file of the first photo, or null. */
  thumbnailUrl: string | null
}

export interface PublicTransitStop {
  stopName: string
  mode: TransitMode
  lineRefs: string[]
  distanceM: number | null
  wheelchair: Wheelchair
}

/** Doc 18 `PublicCourseResponse`: the card fields and the details. */
export interface PublicCourse extends CourseCard {
  providerContact: { phone: string | null; email: string | null } | null
  description: string | null
  adaptationsText: string | null
  companionAllowed: boolean | null
  disabilityTypes: DisabilityType[]
  disabilityOtherText: string | null
  healthWarnings: string | null
  healthReportRequired: boolean
  equipmentNeeded: boolean
  equipmentProvided: boolean | null
  equipmentBuy: boolean | null
  equipmentRent: boolean | null
  equipmentDescription: string | null
  equipmentCostNote: string | null
  hasOtherFees: boolean
  otherFees: string[]
  priceNotes: string | null
  instructorCount: number | null
  instructorNames: string | null
  /** The provider's yes / no answers per feature; null when the course has no venue. */
  venueAccessibility: Partial<Record<AccessibilityFeature, boolean>> | null
  otherAccessibilityText: string | null
  transitStops: PublicTransitStop[]
  photos: ImageResponse[]
  venuePhotos: ImageResponse[]
}

export interface PublicPlace {
  cityId: number | null
  cityName: string | null
  districtId: number | null
  districtName: string | null
  neighborhoodName: string | null
}

export interface PublicVenue {
  place: PublicPlace
  exact: ExactVenue | null
  primary: boolean
  accessibility: Partial<Record<AccessibilityFeature, boolean>>
  otherAccessibilityText: string | null
  transitStops: PublicTransitStop[]
  photos: ImageResponse[]
}

/** Doc 18 `PublicProviderResponse`. */
export interface PublicProvider {
  id: string
  name: string
  providerType: ProviderType
  description: string | null
  contact: { phone: string | null; email: string | null } | null
  website: string | null
  socialLinks: Record<string, string> | null
  workingHours: WorkingHours | null
  workingHoursText: string | null
  ageMin: number | null
  ageMax: number | null
  activitiesText: string | null
  activeAthleteCount: number | null
  worksWithDisabilities: boolean | null
  disabilityApproach: DisabilityApproach | null
  disabilityTypes: DisabilityType[]
  staffExperienceText: string | null
  disabilityNotes: string | null
  disabilityOtherText: string | null
  logo: ImageResponse | null
  venues: PublicVenue[]
  serviceAreas: PublicPlace[]
  publishedCourseCount: number
  courses: CourseCard[]
}

/** One course inside a map pin: enough for a list row. */
export interface MapCourse {
  id: string
  name: string
  providerName: string
  type: CourseType
  branch: NamedRef | null
  customBranchName: string | null
  free: boolean
  monthlyPrice: number | null
  thumbnailUrl: string | null
}

export interface MapPin {
  lat: number
  lng: number
  /** The true number of courses at this pin; `courses` holds the first 10. */
  courseCount: number
  courses: MapCourse[]
}

/** Doc 18 `GET /courses/map`. `truncated`: more courses exist than were read (zoom in or add filters). */
export interface CourseMapResult {
  pins: MapPin[]
  pinCount: number
  courseCount: number
  truncated: boolean
}

/** One bubble of `GET /courses/map/clusters`: where it is, how many, and the box of the courses it holds (to zoom to). */
export interface MapCluster {
  lat: number
  lng: number
  courseCount: number
  venueCount: number
  minLat: number
  minLng: number
  maxLat: number
  maxLng: number
}

export interface CourseClusterResult {
  clusters: MapCluster[]
  clusterCount: number
  courseCount: number
  venueCount: number
  truncated: boolean
}

/** One entry of Kaydettiklerim (doc 17). */
export interface SavedCourse {
  savedAt: string
  card: CourseCard
}

export type ContactTapKind = 'PHONE' | 'EMAIL' | 'WEBSITE' | 'SOCIAL'

// ---- Applications (API doc 19) ----

export type ApplicationStatus =
  | 'SUBMITTED'
  | 'IN_REVIEW'
  | 'TRYOUT_PENDING'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'LEFT'
  | 'REMOVED'
  | 'COURSE_DELETED'
/** Who the application is for: the account holder, their child, or someone else. */
export type ApplicationRelationship = 'SELF' | 'CHILD' | 'OTHER'
/** An enum whitelist, never a field name (any other value is 400 INVALID_REQUEST). */
export type ApplicationSort = 'NEWEST' | 'OLDEST' | 'NAME_ASC' | 'NAME_DESC' | 'STATUS'
export type RejectionReason = 'DID_NOT_ATTEND_TRYOUT' | 'AGE_NOT_SUITABLE' | 'TRYOUT_RESULT' | 'COURSE_FULL' | 'OTHER'

export interface ApplicantBlock {
  firstName: string
  lastName: string
  /** yyyy-MM-dd */
  birthDate: string
  gender: Gender | null
  phone: string | null
  /** 1 to 13 (13 = university), Eğitim only. */
  grade: number | null
}

export interface GuardianBlock {
  firstName: string
  lastName: string
  phone: string
  relationship: GuardianRelationship
}

export interface HealthBlock {
  /** SPORTS only, both or neither. */
  heightCm: number | null
  weightKg: number | null
  hasSupportNeeds: boolean
  supportNeedsText: string | null
}

export interface ApplicationConsents {
  privacyNoticeVersion: string
  guardianConsent?: boolean
  guardianVersion?: string
  healthDataConsent?: boolean
  healthConsentVersion?: string
}

/** `POST /accounts/{accountId}/applications`. Blocks that do not apply are left out, never sent empty. */
export interface ApplicationRequest {
  courseId: string
  applicant: ApplicantBlock
  relationship: ApplicationRelationship
  guardian?: GuardianBlock
  notes?: string
  health?: HealthBlock
  healthWarningsAcknowledged?: boolean
  consents: ApplicationConsents
}

export interface ApplicationTryout {
  /** An instant (UTC). */
  at: string
  place: string
  notes: string | null
}

/** A row of the applicant's list (`ApplicationSummaryResponse`): no health data, no tryout, no phone. */
export interface ApplicationSummary {
  id: string
  version: number
  status: ApplicationStatus
  /** Null if the course were gone. */
  courseId: string | null
  courseType: CourseType | null
  /** Snapshots taken when applying. */
  courseName: string
  providerName: string
  applicantFirstName: string
  applicantLastName: string
  applicantAge: number
  applicantGrade: number | null
  relationship: ApplicationRelationship
  submittedAt: string
  updatedAt: string
  /** The thread of this provider and the applicant account (applying always opens one); null if none. */
  conversationId?: string | null
}

/** A row of the provider's list: the summary plus the shared "seen" state. */
export interface ProviderApplicationSummary extends ApplicationSummary {
  providerSeenAt: string | null
  unseen: boolean
}

/** `ApplicationResponse` (the applicant's own view and the provider's view). */
export interface ApplicationDetail {
  id: string
  /** The thread of this provider and the applicant account (applying always opens one); null if none. */
  conversationId?: string | null
  version: number
  status: ApplicationStatus
  courseId: string | null
  courseType: CourseType | null
  courseName: string
  /** Null when the course is gone. */
  providerId?: string | null
  providerName: string
  applicant: {
    firstName: string
    lastName: string
    birthDate: string
    age: number
    gender: Gender | null
    phone: string | null
    grade: number | null
  }
  relationship: ApplicationRelationship
  guardian: GuardianBlock | null
  notes: string | null
  healthWarningsAcknowledged: boolean
  health: HealthBlock | null
  /** For the applicant only while TRYOUT_PENDING; the provider always sees what it entered. */
  tryout: ApplicationTryout | null
  rejectionReason: RejectionReason | null
  rejectionNote: string | null
  removalNote: string | null
  submittedAt: string
  updatedAt: string
  /** Provider view only. */
  firstResponseAt: string | null
  acceptedAt: string | null
  finalStatusAt: string | null
  /** Every status the application went through with its time, newest first (API doc 19 `history`, 2026-12-23). Missing from an older API. */
  history?: ApplicationStep[]
}

/** One step of an application: the status it moved to and when. */
export interface ApplicationStep {
  status: ApplicationStatus
  at: string
}

export interface TryoutInvitationRequest {
  version: number
  /** An instant, in the future. */
  tryoutAt: string
  tryoutPlace: string
  tryoutNotes?: string
}

export interface RejectRequest {
  version: number
  reason?: RejectionReason
  note?: string
}

export interface RemoveRequest {
  version: number
  note?: string
}
