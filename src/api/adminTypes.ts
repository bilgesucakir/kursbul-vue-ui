/**
 * Types of the admin routes (API doc 23, 28 section 3; DTOs in kursbul-api `dto/admin`).
 * Kept apart from types.ts. Whole provider / course / location / account answers reuse the owner's own types.
 * No list item here carries an email, phone or birth date (the API leaves them out); the single account view does.
 */
import type { Account, Course, CourseStatus, CourseType, ImageResponse, LessonFormat, MembershipState, ProviderRole, ProviderType, TransitStopRequest } from './types'

export type AdminAccountType = 'USER' | 'PROVIDER_MANAGER' | 'ADMIN'
/** DISABLED is "suspended" (Askıya alındı). */
export type AdminAccountStatus = 'ACTIVE' | 'DISABLED'
export type ReportStatus = 'OPEN' | 'RESOLVED' | 'DISMISSED'
export type ReportTargetType = 'REVIEW' | 'MESSAGE' | 'COURSE' | 'PROVIDER' | 'IMAGE'
export type ImageKind = 'PROVIDER_LOGO' | 'COURSE_PHOTO' | 'LOCATION_PHOTO'
export type ChatSide = 'USER' | 'PROVIDER'
export type ActorKind = 'MANAGER' | 'USER' | 'ADMIN' | 'SYSTEM'
export type ActorRole = 'USER' | 'OWNER' | 'STAFF' | 'ADMIN' | 'SYSTEM'
export type MembershipSource = 'APP_STORE' | 'GOOGLE_PLAY'
export type PlanFilter = 'STARTER' | 'PRO'
export type PlanSwitch = 'STARTER' | 'PRO'
export type PromotionStatus = 'DRAFT' | 'ACTIVE' | 'ENDED'
export type ApplicationStatus = string

/** `GET /admin/**` lists answer the shared page shape (`Paged<T>` in types.ts). */

export interface AdminPerson {
  accountId: string
  name: string
}

/** The fixed text that replaces a removed message (doc 23 section 2). */
export const REMOVED_MESSAGE_MARKER = '[removed by admin]'

// ---- Overview (7)
export interface AdminOverview {
  accountsByType: Record<string, number>
  accountsByStatus: Record<string, number>
  providers: Record<string, number>
  coursesByStatus: Record<string, number>
  coursesOnAdminHold: number
  applicationsLast30Days: number
  openReports: number
}

// ---- Reports (1)
export interface AdminReportItem {
  id: string
  targetType: ReportTargetType
  targetId: string
  status: ReportStatus
  reason: string
  /** null when the reporter's account was deleted. */
  reporter: AdminPerson | null
  createdAt: string
  resolvedAt: string | null
}

export interface AdminMessageItem {
  id: string
  side: ChatSide
  senderAccountId: string
  senderName: string
  body: string
  createdAt: string
}

export interface AdminMessageContext {
  conversationId: string
  providerId: string
  providerName: string
  user: AdminPerson
  reported: AdminMessageItem
  before: AdminMessageItem[]
  after: AdminMessageItem[]
}

export interface AdminCourseContext {
  id: string
  name: string
  type: CourseType
  lessonFormat: LessonFormat
  status: CourseStatus
  acceptingApplications: boolean
  publiclyVisible: boolean
  providerId: string
  providerName: string
  providerActive: boolean
}

export interface AdminProviderContext {
  id: string
  name: string
  providerType: ProviderType
  active: boolean
  publiclyVisible: boolean
}

export interface AdminImageContext {
  id: string
  kind: ImageKind
  providerId: string
  providerName: string
  courseId: string | null
  locationId: string | null
  image: ImageResponse
  publiclyVisible: boolean
}

export interface AdminReportTarget {
  exists: boolean
  message: AdminMessageContext | null
  course: AdminCourseContext | null
  provider: AdminProviderContext | null
  image: AdminImageContext | null
}

export interface AdminReportDetail extends AdminReportItem {
  resolvedBy: AdminPerson | null
  resolutionNote: string | null
  target: AdminReportTarget
}

// ---- Activity (3, 4)
export interface AdminActivityEntry {
  id: number
  occurredAt: string
  actorAccountId: string | null
  actorRole: ActorRole
  providerId: string | null
  subjectAccountId: string | null
  action: string
  targetType: string | null
  targetId: string | null
  /** Ids and fixed words; never personal values. */
  details: Record<string, unknown> | null
}

// ---- Accounts
export interface AdminAccountItem {
  id: string
  accountType: AdminAccountType
  status: AdminAccountStatus
  firstName: string
  lastName: string
  emailVerified: boolean
  createdAt: string
}

export interface AdminAccountMembership {
  providerId: string
  providerName: string
  role: ProviderRole
  joinedAt: string
}

export interface AdminAccountView {
  account: Account
  memberships: AdminAccountMembership[]
  counts: { applications: number; savedCourses: number; conversations: number; reportsMade: number }
}

/** Fields an admin may change on an account (never `email`, never `birthDate`). */
export interface AdminAccountChanges {
  firstName?: string
  lastName?: string
  phone?: string | null
  homeCityId?: number | null
  homeDistrictId?: number | null
  homeNeighborhoodId?: number | null
  language?: 'TR' | 'EN'
}

// ---- Providers
export interface AdminProviderItem {
  id: string
  name: string
  providerType: ProviderType
  city: string | null
  active: boolean
  publiclyVisible: boolean
  planCode: string | null
  courseCount: number
  createdAt: string
}

export interface AdminProviderMember {
  accountId: string
  firstName: string
  lastName: string
  role: ProviderRole
  accountStatus: AdminAccountStatus
  joinedAt: string
}

export interface AdminProviderView {
  id: string
  name: string
  providerType: ProviderType
  active: boolean
  publiclyVisible: boolean
  planCode: string | null
  members: AdminProviderMember[]
  membership: {
    state: MembershipState
    planCode: string | null
    freeTrial: boolean
    expiresAt: string | null
    source: MembershipSource | null
    autoRenew: boolean | null
  }
  createdAt: string
  updatedAt: string
}

// ---- Courses
export interface AdminCourseItem {
  id: string
  name: string
  providerId: string
  providerName: string
  type: CourseType
  status: CourseStatus
  onAdminHold: boolean
  acceptingApplications: boolean
  publiclyVisible: boolean
  updatedAt: string
}

export interface AdminCourseDetail {
  /** The provider's own CourseResponse, with onAdminHold and adminHoldNote. */
  course: Course
  providerId: string
  providerName: string
  providerActive: boolean
  publiclyVisible: boolean
  counts: { applications: Record<string, number>; applicationsTotal: number; savedBy: number; conversations: number }
}

export interface AdminCourseAction {
  id: string
  providerId: string
  name: string
  status: CourseStatus
  onAdminHold: boolean
}

// ---- Applications (no health data, ever)
export interface AdminApplicationItem {
  id: string
  status: ApplicationStatus
  courseId: string
  courseType: CourseType
  courseName: string
  providerId: string
  providerName: string
  accountId: string
  applicantFirstName: string
  applicantLastName: string
  submittedAt: string
  updatedAt: string
}

/** Every answer of the form except the health data (owner decision A6). Nested parts are shown as the API sends them. */
export interface AdminApplicationDetail {
  id: string
  status: ApplicationStatus
  courseId: string
  courseType: CourseType
  courseName: string
  providerId: string
  providerName: string
  accountId: string
  applicant: Record<string, unknown> | null
  relationship: string | null
  guardian: Record<string, unknown> | null
  notes: string | null
  healthWarningsAcknowledged: boolean
  tryout: Record<string, unknown> | null
  rejectionReason: string | null
  rejectionNote: string | null
  removalNote: string | null
  submittedAt: string
  updatedAt: string
  firstResponseAt: string | null
  acceptedAt: string | null
  finalStatusAt: string | null
}

// ---- Images, memberships
export interface AdminImageItem {
  id: string
  kind: ImageKind
  providerId: string
  providerName: string
  courseId: string | null
  locationId: string | null
  image: ImageResponse
  publiclyVisible: boolean
  createdAt: string
}

export interface AdminMembershipItem {
  providerId: string
  providerName: string
  state: MembershipState
  planCode: string | null
  /** In the plan's free month (V38). */
  freeTrial: boolean
  source: MembershipSource | null
  expiresAt: string | null
  autoRenew: boolean | null
}

// ---- Branches
export interface AdminBranchNode {
  id: number
  slug: string
  nameTr: string
  nameEn: string
  active: boolean
  courseCount: number
  publishedCount: number
}
export interface AdminSubBranchNode extends AdminBranchNode {}
export interface AdminBranch extends AdminBranchNode {
  subBranches: AdminSubBranchNode[]
}
export interface AdminCategory extends AdminBranchNode {
  branches: AdminBranch[]
}
export interface AdminBranchTree {
  types: { type: CourseType; courseCount: number; publishedCount: number; categories: AdminCategory[] }[]
  uncategorized: AdminBranch[]
}
export interface AdminCustomBranch {
  name: string
  type: CourseType
  courseCount: number
  publishedCount: number
}

/**
 * POST /admin/custom-branches/promote, three modes: a new branch (`categoryId`, `nameTr`, `nameEn`), a new sub-branch (`parentBranchId`,
 * names; no `categoryId`), or onto an existing branch (`targetBranchId` only, none of the others).
 */
export interface PromoteBranchRequest {
  type: CourseType
  /** The typed name as providers wrote it (matches `course.custom_branch_name`). */
  name: string
  categoryId?: number
  parentBranchId?: number
  targetBranchId?: number
  nameTr?: string
  nameEn?: string
  slug?: string
  note?: string
}
export interface PromoteBranchResult {
  branchId?: number | null
  subBranchId?: number | null
  movedCourses: number
}

/** PUT .../locations/{id}/transit-stops: the whole new list (the kurum's own TransitStopRequest) plus the note. */
export interface AdminTransitStopsEdit {
  note: string
  stops: TransitStopRequest[]
}

// ---- Answers of actions
export interface AdminDeletionResult {
  id: string
  targetType: string
  removed: Record<string, number>
}
export interface AdminImageRemoved {
  id: string
  kind: ImageKind
  providerId: string
}
export interface AdminMessageRemoved {
  id: string
  conversationId: string
  body: string
}

// ---- Edits: `changes` holds only the fields to change; `null` clears a field
export interface AdminEdit<C> {
  /** Required, 1 to 500 characters, no personal data. For provider, location and course edits the provider's team sees it. */
  note: string
  /** The version the admin saw (providers, locations, courses). Never inside `changes`. */
  version?: number
  changes: C
}

// ---- Promotions (doc 28 section 3)
export interface AdminPromotion {
  id: string
  version: number
  sponsorName: string
  titleTr: string
  titleEn: string
  bodyTr: string | null
  bodyEn: string | null
  code: string | null
  url: string | null
  startsAt: string
  endsAt: string
  status: PromotionStatus
  sortOrder: number
  shownNow: boolean
  createdBy: string
  createdAt: string
  updatedAt: string
}

export interface AdminPromotionRequest {
  sponsorName: string
  titleTr: string
  titleEn: string
  bodyTr?: string | null
  bodyEn?: string | null
  code?: string | null
  url?: string | null
  startsAt: string
  endsAt: string
  /** DRAFT or ACTIVE; ENDED only through the end route. */
  status?: 'DRAFT' | 'ACTIVE'
  sortOrder?: number
  /** Required on a replace (PUT), ignored on create. */
  version?: number
}

// ---- Two-factor (doc 23 section 9)
export interface TwoFactorStatus {
  enabled: boolean
  enrolmentPending: boolean
  recoveryCodesRemaining: number
}
/** Shown once. */
export interface TwoFactorEnrolment {
  otpauthUri: string
  secret: string
}
/** Shown once. */
export interface TwoFactorConfirmed {
  recoveryCodes: string[]
}

// ---- Filters (what the list pages keep in the address)
export interface ReportFilters { status?: ReportStatus; targetType?: ReportTargetType }
export interface ActivityFilters {
  providerId?: string
  actorAccountId?: string
  subjectAccountId?: string
  targetType?: string
  targetId?: string
  action?: string
  actorKind?: ActorKind
  /** Local days, yyyy-mm-dd (Istanbul). */
  from?: string
  to?: string
}
export interface AccountFilters { type?: AdminAccountType; status?: AdminAccountStatus; q?: string }
export interface AdminProviderFilters { q?: string; active?: boolean; visible?: boolean; type?: ProviderType }
export interface AdminCourseFilters { q?: string; status?: CourseStatus; type?: CourseType; providerId?: string; onHold?: boolean }
export interface AdminApplicationFilters { status?: string; courseId?: string; providerId?: string; type?: CourseType; from?: string; to?: string }
export interface AdminImageFilters { kind?: ImageKind; providerId?: string }
export interface AdminMembershipFilters { state?: MembershipState; plan?: PlanFilter; source?: MembershipSource }
