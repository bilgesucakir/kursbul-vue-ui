/**
 * The course form (API docs 16 and 02): state <-> API request, the type rules, the discount arithmetic and the checks.
 * Pure functions, no network. The API repeats every rule; the checks here only save a round trip and say it under the field.
 * A field is named by a key (`name`, `age`, `slot.2`...); `tabOfField` says which tab holds it.
 */
import type {
  BillingPeriod,
  Course,
  CourseDisabilityApproach,
  CourseGender,
  CourseLevel,
  CourseRequest,
  CourseType,
  DisabilityType,
  DiscountType,
  LessonFormat,
  LocationMode,
  PeriodType,
  ProviderType,
} from '@/api/types'
import { t } from '@/i18n'

export const COURSE_TYPES: CourseType[] = ['SPORTS', 'ART', 'MUSIC', 'CRAFTS_HOBBIES', 'EDUCATION']
export const LESSON_FORMATS: LessonFormat[] = ['GROUP', 'ONE_TO_ONE']
export const LOCATION_MODES: LocationMode[] = ['VENUE', 'CLIENT_HOME', 'OUTDOORS', 'ONLINE', 'TO_BE_AGREED']
export const GENDERS: CourseGender[] = ['ALL', 'MALE', 'FEMALE']
export const LEVELS: CourseLevel[] = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED']
export const APPROACHES: CourseDisabilityApproach[] = ['STANDARD', 'INCLUSIVE', 'DISABILITY_SPECIFIC']
export const COURSE_DISABILITY_TYPES: DisabilityType[] = ['PHYSICAL', 'VISUAL', 'HEARING', 'INTELLECTUAL', 'AUTISM_SPECTRUM', 'OTHER']
export const PERIOD_TYPES: PeriodType[] = ['ALL_YEAR', 'SEASONAL', 'FIXED_DURATION']
export const BILLING_PERIODS: BillingPeriod[] = ['MONTHLY', 'PER_TERM', 'YEARLY', 'PER_SESSION', 'ONE_TIME']
/** 1 = Monday ... 7 = Sunday (API). */
export const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 7] as const
/** 1 to 12 = school grades, 13 = university (API doc 16). */
export const GRADE_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as const

export const LIMITS = {
  name: 150,
  description: 5000,
  customBranch: 80,
  subBranches: 10,
  disabilityOther: 200,
  adaptations: 1000,
  healthWarnings: 1000,
  priceNotes: 300,
  equipmentDescription: 500,
  equipmentCostNote: 200,
  otherFeeName: 80,
  otherFees: 20,
  slots: 21,
  capacity: 100000,
  instructorCount: 200,
  /** The highest price and discount in TL, as for aidat (API doc 16). */
  price: 1_000_000,
  instructorNames: 300,
} as const

export type Tri = '' | 'yes' | 'no'
export type DiscountChoice = 'NONE' | DiscountType

export interface SlotForm {
  key: number
  day: string
  start: string
  end: string
}

export interface FeeForm {
  key: number
  name: string
}

export interface CourseForm {
  /** The version the form was loaded with; null for a new course. */
  version: number | null
  type: CourseType | ''
  lessonFormat: LessonFormat | ''
  name: string
  description: string
  /** A branch id as text, `OTHER` for a typed name, or '' for nothing chosen. */
  branch: string
  customBranchName: string
  subBranchIds: number[]
  para: boolean
  locationMode: LocationMode | ''
  locationId: string
  gender: CourseGender
  ageMin: string
  ageMax: string
  /** Eğitim only: all levels, or a range of grades. */
  allGradeLevels: boolean
  gradeMin: string
  gradeMax: string
  level: CourseLevel | ''
  tryoutRequired: boolean
  freeTrial: boolean
  healthReportRequired: boolean
  disabilityApproach: CourseDisabilityApproach | ''
  disabilityTypes: DisabilityType[]
  disabilityOtherText: string
  adaptationsText: string
  companionAllowed: boolean
  healthWarnings: string
  instructorCount: string
  instructorNames: string
  periodType: PeriodType | ''
  startDate: string
  endDate: string
  slots: SlotForm[]
  capacity: string
  free: Tri
  priceAmount: string
  billingPeriod: BillingPeriod | ''
  priceNotes: string
  discountChoice: DiscountChoice
  discountValue: string
  discountEndsAt: string
  equipmentNeeded: Tri
  equipmentProvided: boolean
  equipmentBuy: boolean
  equipmentRent: boolean
  equipmentDescription: string
  equipmentCostNote: string
  hasOtherFees: Tri
  otherFees: FeeForm[]
}

/** Field key to message. Keys: see `tabOfField`. `slot.N` is one schedule row. */
export type CourseErrors = Record<string, string>

let nextKey = 1
export function emptySlot(): SlotForm {
  return { key: nextKey++, day: '1', start: '', end: '' }
}
export function emptyFee(name = ''): FeeForm {
  return { key: nextKey++, name }
}

export function emptyCourseForm(): CourseForm {
  return {
    version: null,
    type: '',
    lessonFormat: '',
    name: '',
    description: '',
    branch: '',
    customBranchName: '',
    subBranchIds: [],
    para: false,
    locationMode: '',
    locationId: '',
    gender: 'ALL',
    ageMin: '',
    ageMax: '',
    allGradeLevels: false,
    gradeMin: '',
    gradeMax: '',
    level: '',
    tryoutRequired: false,
    freeTrial: false,
    healthReportRequired: false,
    disabilityApproach: '',
    disabilityTypes: [],
    disabilityOtherText: '',
    adaptationsText: '',
    companionAllowed: false,
    healthWarnings: '',
    instructorCount: '',
    instructorNames: '',
    periodType: '',
    startDate: '',
    endDate: '',
    slots: [emptySlot()],
    capacity: '',
    free: '',
    priceAmount: '',
    billingPeriod: '',
    priceNotes: '',
    discountChoice: 'NONE',
    discountValue: '',
    discountEndsAt: '',
    equipmentNeeded: '',
    equipmentProvided: false,
    equipmentBuy: false,
    equipmentRent: false,
    equipmentDescription: '',
    equipmentCostNote: '',
    hasOtherFees: '',
    otherFees: [],
  }
}

// ---- type rules (doc 16 matrix) ----

export function isSports(type: CourseType | ''): boolean {
  return type === 'SPORTS'
}
/** Eğitim uses grades instead of ages. */
export function usesGrades(type: CourseType | ''): boolean {
  return type === 'EDUCATION'
}

/** Where a course may happen, by kurum type (doc 16): a club, school or municipality has a venue or teaches online; an individual may use all five. */
export function allowedLocationModes(providerType: ProviderType | null | undefined): LocationMode[] {
  return providerType === 'INDIVIDUAL' ? LOCATION_MODES : ['VENUE', 'ONLINE']
}

/**
 * Picking a type: the branch belongs to one type, so it is cleared; sports-only answers are reset when the new type
 * is not Spor; ages and grades swap for Eğitim. Returns nothing, changes the form.
 */
export function changeType(form: CourseForm, type: CourseType | ''): void {
  if (form.type === type) return
  form.type = type
  form.branch = ''
  form.customBranchName = ''
  form.subBranchIds = []
  if (!isSports(type)) {
    form.gender = 'ALL'
    form.para = false
    form.tryoutRequired = false
    form.healthReportRequired = false
  }
  if (usesGrades(type)) {
    form.ageMin = ''
    form.ageMax = ''
  } else {
    form.allGradeLevels = false
    form.gradeMin = ''
    form.gradeMax = ''
  }
}

/** Picking another branch drops the sub-branches (they belong to one branch). A typed name has none. */
export function changeBranch(form: CourseForm, branch: string): void {
  if (form.branch === branch) return
  form.branch = branch
  form.subBranchIds = []
  if (branch !== 'OTHER') form.customBranchName = ''
}

/** Free: no price, no billing period, no discount. */
export function changeFree(form: CourseForm, free: Tri): void {
  form.free = free
  if (free === 'yes') {
    form.priceAmount = ''
    form.billingPeriod = ''
    form.discountChoice = 'NONE'
    form.discountValue = ''
    form.discountEndsAt = ''
  }
}

// ---- numbers and money ----

const MARKS = /\s|₺|TL/gi
const amountLimit = (): string => t.courses.v.amountTooLarge(LIMITS.price)

/** The amount with a dot before the decimals: "1.200,50 TL" is "1200.50". */
function plain(raw: string): string {
  const s = raw.replace(MARKS, '')
  return /^[1-9]\d{0,2}(\.\d{3})+(,\d{1,2})?$/.test(s) ? s.replaceAll('.', '').replace(',', '.') : s.replaceAll(',', '.')
}

/** What is wrong with an amount in TL: nothing above 0, more than the limit, or more than two decimals. '' = fine. */
function amountProblem(raw: string): string {
  const m = /^(\d+)(?:\.(\d*))?$/.exec(plain(raw))
  if (!m) return t.courses.v.priceRequired
  if (Number(plain(raw)) > LIMITS.price) return amountLimit()
  if ((m[2] ?? '').length > 2) return t.courses.v.amountDecimals
  return parseDecimal2(raw) ? '' : t.courses.v.priceRequired
}

/**
 * Yaklaşık maliyet is free text ("Satın almak için yaklaşık 3000 TL"): an amount alone follows `amountProblem`, one in a sentence
 * may not be too large.
 */
function costProblem(note: string): string {
  if (/^-?[\d.,]+$/.test(note.replace(MARKS, ''))) return amountProblem(note)
  return (note.match(/\d[\d.]*/g) ?? []).some((n) => Number(n.replaceAll('.', '')) > LIMITS.price) ? amountLimit() : ''
}

/** "1200", "1200,5", "1200.50", "1.200" and "1.200,50" are read. Returns hundredths, or null. At most 8 whole digits. */
export function parseDecimal2(raw: string): number | null {
  const s = plain(raw)
  const m = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(s)
  if (!m) return null
  return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || '0')
}

/** Hundredths to the number the API takes (two decimals at most). */
export function fromHundredths(h: number): number {
  return h / 100
}

/** The price after the discount, in hundredths, rounded half up (the API does the same). Null when the pair is not valid. */
export function discountedHundredths(priceH: number, choice: DiscountChoice, valueH: number): number | null {
  if (choice === 'PERCENT') {
    if (valueH < 100 || valueH > 9900) return null
    return Math.floor((priceH * (10000 - valueH) + 5000) / 10000)
  }
  if (choice === 'AMOUNT') {
    if (valueH <= 0 || valueH >= priceH) return null
    return priceH - valueH
  }
  return null
}

export interface PricePreview {
  /** The full price, shown struck through. */
  old: number
  /** The price people will see. */
  now: number
}

/** What the course page will show: null while there is no valid discount (or the course is free). */
export function pricePreview(form: Pick<CourseForm, 'free' | 'priceAmount' | 'discountChoice' | 'discountValue'>): PricePreview | null {
  if (form.free !== 'no' || form.discountChoice === 'NONE') return null
  const priceH = parseDecimal2(form.priceAmount)
  const valueH = parseDecimal2(form.discountValue)
  if (priceH === null || priceH <= 0 || valueH === null) return null
  const nowH = discountedHundredths(priceH, form.discountChoice, valueH)
  return nowH === null ? null : { old: fromHundredths(priceH), now: fromHundredths(nowH) }
}

/** True when the end date is before `today` ("yyyy-MM-dd"): the discount would not show (the API still accepts it). */
export function discountEnded(endsAt: string, today: string): boolean {
  return endsAt !== '' && endsAt < today
}

// ---- schedule ----

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

/** "17:00:00" to "17:00". */
export function shortTime(v: string): string {
  return v.length >= 5 ? v.slice(0, 5) : v
}

function minutes(v: string): number {
  return Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5))
}

/**
 * Checks the weekly rows: 1 to 21, each with a day and times, the end after the start, and no overlap on one day
 * (back to back is fine). Keys: `slots` for the list as a whole, `slot.N` for row N (0-based).
 */
export function validateSlots(slots: readonly SlotForm[]): CourseErrors {
  const errors: CourseErrors = {}
  if (slots.length === 0) errors.slots = t.courses.v.slotsMin
  if (slots.length > LIMITS.slots) errors.slots = t.courses.v.slotsMax(LIMITS.slots)
  const ok: number[] = []
  slots.forEach((s, i) => {
    if (!TIME.test(s.start) || !TIME.test(s.end)) {
      errors[`slot.${i}`] = t.courses.v.slotTimes
    } else if (minutes(s.end) <= minutes(s.start)) {
      errors[`slot.${i}`] = t.courses.v.slotOrder
    } else {
      ok.push(i)
    }
  })
  for (const i of ok) {
    for (const j of ok) {
      if (j <= i || slots[i]!.day !== slots[j]!.day) continue
      if (minutes(slots[i]!.start) < minutes(slots[j]!.end) && minutes(slots[j]!.start) < minutes(slots[i]!.end)) {
        errors[`slot.${j}`] ??= t.courses.v.slotOverlap
      }
    }
  }
  return errors
}

// ---- checks ----

function whole(raw: string, min: number, max: number): number | null {
  const s = raw.trim()
  if (!/^\d{1,7}$/.test(s)) return null
  const n = Number(s)
  return n >= min && n <= max ? n : null
}

/** Everything the API would refuse that can be seen in the form. Empty object = nothing wrong. */
export function validateCourse(f: CourseForm): CourseErrors {
  const e: CourseErrors = {}
  const req = t.validation.required

  // Bilgiler
  if (!f.type) e.type = t.courses.v.typeRequired
  if (!f.lessonFormat) e.lessonFormat = t.courses.v.formatRequired
  if (!f.name.trim()) e.name = req
  else if (f.name.trim().length > LIMITS.name) e.name = t.validation.maxLength(LIMITS.name)
  if (f.description.length > LIMITS.description) e.description = t.validation.maxLength(LIMITS.description)

  if (f.type) {
    if (!f.branch) e.branch = t.courses.v.branchRequired
    else if (f.branch === 'OTHER') {
      const n = f.customBranchName.trim()
      if (!n) e.customBranchName = req
      else if (n.length > LIMITS.customBranch) e.customBranchName = t.validation.maxLength(LIMITS.customBranch)
    }
  }
  if (f.subBranchIds.length > LIMITS.subBranches) e.subBranchIds = t.courses.v.subBranchesMax(LIMITS.subBranches)

  if (!f.locationMode) e.locationMode = t.courses.v.placeRequired
  else if (f.locationMode === 'VENUE' && !f.locationId) e.location = t.courses.v.venueRequired

  if (usesGrades(f.type)) {
    if (!f.allGradeLevels) {
      const lo = whole(f.gradeMin, 1, 13)
      const hi = whole(f.gradeMax, 1, 13)
      if (lo === null || hi === null) e.grades = t.courses.v.gradesRequired
      else if (lo > hi) e.grades = t.courses.v.gradeOrder
    }
  } else if (f.type) {
    const lo = whole(f.ageMin, 0, 120)
    const hiRaw = f.ageMax.trim()
    const hi = hiRaw === '' ? null : whole(hiRaw, 0, 120)
    if (lo === null) e.age = t.courses.v.ageMinRequired
    else if (hiRaw !== '' && hi === null) e.age = t.validation.wholeNumber(0, 120)
    else if (hi !== null && lo > hi) e.age = t.validation.ageRange
  }

  if (!f.disabilityApproach) e.disabilityApproach = t.validation.disabilityApproachRequired
  else if (f.disabilityApproach !== 'STANDARD') {
    if (f.disabilityTypes.length === 0) e.disabilityTypes = t.validation.disabilityTypesRequired
    else if (f.disabilityTypes.includes('OTHER') && !f.disabilityOtherText.trim()) e.disabilityOtherText = t.validation.disabilityOtherRequired
  }
  if (f.disabilityOtherText.length > LIMITS.disabilityOther) e.disabilityOtherText = t.validation.maxLength(LIMITS.disabilityOther)
  if (f.adaptationsText.length > LIMITS.adaptations) e.adaptationsText = t.validation.maxLength(LIMITS.adaptations)
  if (f.healthWarnings.length > LIMITS.healthWarnings) e.healthWarnings = t.validation.maxLength(LIMITS.healthWarnings)
  if (f.instructorCount.trim() !== '' && whole(f.instructorCount, 1, LIMITS.instructorCount) === null) {
    e.instructorCount = t.validation.wholeNumber(1, LIMITS.instructorCount)
  }
  if (f.instructorNames.length > LIMITS.instructorNames) e.instructorNames = t.validation.maxLength(LIMITS.instructorNames)

  // Program ve ücret
  if (!f.periodType) e.periodType = t.courses.v.periodRequired
  else if (f.periodType !== 'ALL_YEAR') {
    if (!f.startDate || !f.endDate) e.dates = t.courses.v.datesRequired
    else if (f.endDate < f.startDate) e.dates = t.courses.v.dateOrder
  }
  Object.assign(e, validateSlots(f.slots))
  if (f.capacity.trim() !== '' && whole(f.capacity, 1, LIMITS.capacity) === null) e.capacity = t.validation.wholeNumber(1, LIMITS.capacity)

  if (!f.free) e.free = t.courses.v.freeRequired
  if (f.free === 'no') {
    const problem = amountProblem(f.priceAmount)
    if (problem) e.price = problem
    if (!f.billingPeriod) e.billingPeriod = t.courses.v.billingRequired
  }
  if (f.priceNotes.length > LIMITS.priceNotes) e.priceNotes = t.validation.maxLength(LIMITS.priceNotes)

  if (f.free === 'no' && f.discountChoice !== 'NONE') {
    const v = parseDecimal2(f.discountValue)
    const p = parseDecimal2(f.priceAmount)
    const problem = amountProblem(f.discountValue)
    if (!f.discountValue.trim()) e.discountValue = f.discountChoice === 'PERCENT' ? t.courses.v.percentRange : t.courses.v.amountRequired
    else if (problem === t.courses.v.amountDecimals) e.discountValue = problem
    else if (f.discountChoice === 'PERCENT') {
      if (v === null || v < 100 || v > 9900) e.discountValue = t.courses.v.percentRange
    } else if (problem) e.discountValue = problem
    else if (p !== null && v !== null && v >= p) e.discountValue = t.courses.v.amountBelowPrice
  }

  if (!f.equipmentNeeded) e.equipment = t.courses.v.equipmentRequired
  else if (f.equipmentNeeded === 'yes') {
    if (!f.equipmentProvided && !f.equipmentBuy && !f.equipmentRent) e.equipment = t.courses.v.equipmentMethod
    else if ((f.equipmentBuy || f.equipmentRent) && !f.equipmentDescription.trim()) e.equipmentDescription = req
  }
  if (f.equipmentDescription.length > LIMITS.equipmentDescription) e.equipmentDescription = t.validation.maxLength(LIMITS.equipmentDescription)
  if (f.equipmentCostNote.length > LIMITS.equipmentCostNote) e.equipmentCostNote = t.validation.maxLength(LIMITS.equipmentCostNote)
  else if (f.equipmentNeeded === 'yes' && f.equipmentCostNote.trim()) {
    const problem = costProblem(f.equipmentCostNote)
    if (problem) e.equipmentCostNote = problem
  }

  if (!f.hasOtherFees) e.otherFees = t.courses.v.feesRequired
  else if (f.hasOtherFees === 'yes') {
    const names = f.otherFees.map((x) => x.name.trim()).filter(Boolean)
    if (names.length === 0) e.otherFees = t.courses.v.feesNames
    else if (names.length > LIMITS.otherFees) e.otherFees = t.courses.v.feesMax(LIMITS.otherFees)
    else if (names.some((n) => n.length > LIMITS.otherFeeName)) e.otherFees = t.validation.maxLength(LIMITS.otherFeeName)
  }
  return e
}

// ---- fields and tabs ----

export type CourseTab = 'info' | 'schedule'

const SCHEDULE_FIELDS = new Set([
  'periodType', 'dates', 'slots', 'capacity', 'free', 'price', 'billingPeriod', 'priceNotes', 'discountValue', 'discount',
  'equipment', 'equipmentDescription', 'equipmentCostNote', 'otherFees',
])

/** Which tab holds the field with this key. */
export function tabOfField(field: string): CourseTab {
  return field.startsWith('slot.') || SCHEDULE_FIELDS.has(field) ? 'schedule' : 'info'
}

/** The tab of the first wrong field, or null when nothing is wrong. Bilgiler comes first. */
export function firstTabWithErrors(errors: CourseErrors): CourseTab | null {
  const tabs = Object.keys(errors).map(tabOfField)
  if (tabs.length === 0) return null
  return tabs.includes('info') ? 'info' : 'schedule'
}

/** The API's error codes that belong to one field (doc 16). Other codes go to the top of the page. */
const CODE_FIELDS: Record<string, string> = {
  INVALID_BRANCH: 'branch',
  UNKNOWN_BRANCH: 'branch',
  TYPE_BRANCH_MISMATCH: 'branch',
  SUB_BRANCH_MISMATCH: 'subBranchIds',
  LOCATION_REQUIRED: 'location',
  UNKNOWN_LOCATION: 'location',
  LOCATION_MODE_MISMATCH: 'location',
  LOCATION_MODE_NOT_ALLOWED: 'locationMode',
  TRYOUT_SPORTS_ONLY: 'tryoutRequired',
  GENDER_SPORTS_ONLY: 'gender',
  PARA_SPORTS_ONLY: 'para',
  HEALTH_REPORT_SPORTS_ONLY: 'healthReportRequired',
  GRADES_EDUCATION_ONLY: 'grades',
  GRADES_REQUIRED: 'grades',
  GRADES_INCONSISTENT: 'grades',
  INVALID_GRADE_RANGE: 'grades',
  AGE_REQUIRED: 'age',
  AGE_NOT_FOR_EDUCATION: 'age',
  INVALID_AGE_RANGE: 'age',
  DISABILITY_TYPES_REQUIRED: 'disabilityTypes',
  DISABILITY_OTHER_TEXT_REQUIRED: 'disabilityOtherText',
  DISABILITY_INFO_INCONSISTENT: 'disabilityTypes',
  PERIOD_DATES_REQUIRED: 'dates',
  PERIOD_DATES_NOT_ALLOWED: 'dates',
  INVALID_DATE_RANGE: 'dates',
  INVALID_SCHEDULE: 'slots',
  SCHEDULE_OVERLAP: 'slots',
  PRICE_REQUIRED: 'price',
  PRICE_INCONSISTENT: 'price',
  UNSUPPORTED_CURRENCY: 'price',
  BILLING_PERIOD_REQUIRED: 'billingPeriod',
  EQUIPMENT_INCONSISTENT: 'equipment',
  EQUIPMENT_METHOD_REQUIRED: 'equipment',
  EQUIPMENT_DESCRIPTION_REQUIRED: 'equipmentDescription',
  OTHER_FEES_REQUIRED: 'otherFees',
  OTHER_FEES_INCONSISTENT: 'otherFees',
  INVALID_DISCOUNT: 'discountValue',
  DISCOUNT_INCONSISTENT: 'discountValue',
  DISCOUNT_ON_FREE_COURSE: 'discountValue',
}

export function fieldForCourseErrorCode(code: string): string | null {
  return CODE_FIELDS[code] ?? null
}

// ---- state <-> API ----

const text = (v: string | null | undefined): string => v ?? ''
const num = (v: number | null | undefined): string => (v === null || v === undefined ? '' : String(v))
const money = (v: number | null | undefined): string => (v === null || v === undefined ? '' : String(v).replace('.', ','))
const tri = (v: boolean): Tri => (v ? 'yes' : 'no')

export function courseToForm(c: Course): CourseForm {
  return {
    version: c.version,
    type: c.type,
    lessonFormat: c.lessonFormat,
    name: c.name,
    description: text(c.description),
    branch: c.branch ? String(c.branch.id) : c.customBranchName ? 'OTHER' : '',
    customBranchName: text(c.customBranchName),
    subBranchIds: c.subBranches.map((s) => s.id),
    para: c.para,
    locationMode: c.locationMode,
    locationId: text(c.locationId),
    gender: c.gender,
    ageMin: num(c.ageMin),
    ageMax: num(c.ageMax),
    allGradeLevels: c.allGradeLevels,
    gradeMin: num(c.gradeMin),
    gradeMax: num(c.gradeMax),
    level: c.level ?? '',
    tryoutRequired: c.tryoutRequired,
    freeTrial: c.freeTrial,
    healthReportRequired: c.healthReportRequired,
    disabilityApproach: c.disabilityApproach,
    disabilityTypes: [...c.disabilityTypes],
    disabilityOtherText: text(c.disabilityOtherText),
    adaptationsText: text(c.adaptationsText),
    companionAllowed: c.companionAllowed === true,
    healthWarnings: text(c.healthWarnings),
    instructorCount: num(c.instructorCount),
    instructorNames: text(c.instructorNames),
    periodType: c.periodType,
    startDate: text(c.startDate),
    endDate: text(c.endDate),
    slots: c.scheduleSlots.length
      ? c.scheduleSlots.map((s) => ({ key: nextKey++, day: String(s.dayOfWeek), start: shortTime(s.startTime), end: shortTime(s.endTime) }))
      : [emptySlot()],
    capacity: num(c.capacity),
    free: tri(c.free),
    priceAmount: money(c.priceAmount),
    billingPeriod: c.billingPeriod ?? '',
    priceNotes: text(c.priceNotes),
    discountChoice: c.discountType ?? 'NONE',
    discountValue: money(c.discountValue),
    discountEndsAt: text(c.discountEndsAt),
    equipmentNeeded: tri(c.equipmentNeeded),
    equipmentProvided: c.equipmentProvided,
    equipmentBuy: c.equipmentBuy,
    equipmentRent: c.equipmentRent,
    equipmentDescription: text(c.equipmentDescription),
    equipmentCostNote: text(c.equipmentCostNote),
    hasOtherFees: tri(c.hasOtherFees),
    otherFees: c.otherFees.map((n) => emptyFee(n)),
  }
}

const orNull = (v: string): string | null => (v.trim() === '' ? null : v.trim())
const intOrNull = (v: string): number | null => (v.trim() === '' ? null : Number(v.trim()))

/**
 * The request body. It only holds what the rules allow for the chosen type, so a value left over from another type
 * (an age after switching to Eğitim) is never sent. Call it only after `validateCourse` found nothing.
 */
export function formToRequest(f: CourseForm): CourseRequest {
  const sports = isSports(f.type)
  const grades = usesGrades(f.type)
  const venue = f.locationMode === 'VENUE'
  const other = f.branch === 'OTHER'
  const priced = f.free === 'no'
  const discounted = priced && f.discountChoice !== 'NONE'
  const needsEquipment = f.equipmentNeeded === 'yes'
  const approachOpen = f.disabilityApproach !== 'STANDARD'
  const types = approachOpen ? f.disabilityTypes : []
  const fees = f.hasOtherFees === 'yes' ? f.otherFees.map((x) => x.name.trim()).filter(Boolean) : []
  const priceH = priced ? parseDecimal2(f.priceAmount) : null
  const valueH = discounted ? parseDecimal2(f.discountValue) : null
  const body: CourseRequest = {
    type: f.type as CourseType,
    lessonFormat: f.lessonFormat as LessonFormat,
    name: f.name.trim(),
    description: orNull(f.description),
    branchId: other ? null : Number(f.branch),
    customBranchName: other ? f.customBranchName.trim() : null,
    subBranchIds: other ? [] : f.subBranchIds,
    para: sports && f.para,
    locationMode: f.locationMode as LocationMode,
    locationId: venue ? f.locationId : null,
    gender: sports ? f.gender : 'ALL',
    ageMin: grades ? null : intOrNull(f.ageMin),
    ageMax: grades ? null : intOrNull(f.ageMax),
    gradeMin: grades && !f.allGradeLevels ? intOrNull(f.gradeMin) : null,
    gradeMax: grades && !f.allGradeLevels ? intOrNull(f.gradeMax) : null,
    allGradeLevels: grades && f.allGradeLevels,
    level: f.level || null,
    tryoutRequired: sports && f.tryoutRequired,
    freeTrial: f.freeTrial,
    disabilityApproach: f.disabilityApproach as CourseDisabilityApproach,
    disabilityTypes: types,
    disabilityOtherText: types.includes('OTHER') ? f.disabilityOtherText.trim() : null,
    adaptationsText: orNull(f.adaptationsText),
    companionAllowed: f.companionAllowed,
    healthWarnings: orNull(f.healthWarnings),
    healthReportRequired: sports && f.healthReportRequired,
    periodType: f.periodType as PeriodType,
    startDate: f.periodType === 'ALL_YEAR' ? null : orNull(f.startDate),
    endDate: f.periodType === 'ALL_YEAR' ? null : orNull(f.endDate),
    scheduleSlots: f.slots.map((s) => ({ dayOfWeek: Number(s.day), startTime: s.start, endTime: s.end })),
    free: !priced,
    priceAmount: priceH === null ? null : fromHundredths(priceH),
    currency: 'TRY',
    billingPeriod: priced ? ((f.billingPeriod || null) as BillingPeriod | null) : null,
    priceNotes: orNull(f.priceNotes),
    discountType: discounted ? (f.discountChoice as DiscountType) : null,
    discountValue: valueH === null ? null : fromHundredths(valueH),
    discountEndsAt: discounted ? orNull(f.discountEndsAt) : null,
    equipmentNeeded: needsEquipment,
    equipmentProvided: needsEquipment && f.equipmentProvided,
    equipmentBuy: needsEquipment && f.equipmentBuy,
    equipmentRent: needsEquipment && f.equipmentRent,
    equipmentDescription: needsEquipment && (f.equipmentBuy || f.equipmentRent) ? orNull(f.equipmentDescription) : null,
    equipmentCostNote: needsEquipment ? orNull(f.equipmentCostNote) : null,
    hasOtherFees: f.hasOtherFees === 'yes',
    otherFees: fees,
    capacity: intOrNull(f.capacity),
    instructorCount: intOrNull(f.instructorCount),
    instructorNames: orNull(f.instructorNames),
  }
  if (f.version !== null) body.version = f.version
  return body
}

/** A comparable copy without ids and the version: two forms with the same snapshot hold the same input. */
export function snapshot(f: CourseForm): string {
  return JSON.stringify({
    ...f,
    version: null,
    slots: f.slots.map((s) => [s.day, s.start, s.end]),
    otherFees: f.otherFees.map((x) => x.name),
  })
}

// ---- a colleague saved first (409 STALE_VERSION) ----

export type FormKey = Exclude<keyof CourseForm, 'version'>

/** The comparable value of one field (rows without their ids). */
function valueOf(f: CourseForm, key: FormKey): string {
  if (key === 'slots') return JSON.stringify(f.slots.map((s) => [s.day, s.start, s.end]))
  if (key === 'otherFees') return JSON.stringify(f.otherFees.map((x) => x.name))
  return JSON.stringify(f[key])
}

/** The fields where `mine` differs from `theirs` (the latest saved form): what the person would lose by loading the latest. */
export function changedFields(theirs: CourseForm, mine: CourseForm): FormKey[] {
  return (Object.keys(mine) as (keyof CourseForm)[])
    .filter((k): k is FormKey => k !== 'version')
    .filter((k) => valueOf(theirs, k) !== valueOf(mine, k))
}

/** Puts the person's own values back into `target` for the given fields (rows get new ids). The version stays the latest one. */
export function restoreFields(target: CourseForm, mine: CourseForm, keys: readonly FormKey[]): void {
  const dest = target as unknown as Record<string, unknown>
  for (const k of keys) {
    if (k === 'slots') target.slots = mine.slots.map((s) => ({ ...s, key: nextKey++ }))
    else if (k === 'otherFees') target.otherFees = mine.otherFees.map((x) => emptyFee(x.name))
    else if (Array.isArray(mine[k])) dest[k] = [...(mine[k] as unknown[])]
    else dest[k] = mine[k]
  }
}

/** A short text for the "your unsaved changes" list: the value of a short text field, otherwise nothing. */
export function shortValue(f: CourseForm, key: FormKey): string {
  const v = f[key]
  return typeof v === 'string' && v.length > 0 && v.length <= 60 ? v : ''
}
