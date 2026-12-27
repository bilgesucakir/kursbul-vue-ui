import { describe, expect, it } from 'vitest'
import { ApiError } from '@/api/client'
import { en } from './en'
import { tr } from './tr'
import { errorMessage, setLang, t } from './index'

/** Every code the Kurum pages can get (API docs 15, 25, 27). */
const CODES = [
  'OWNER_ONLY', 'STALE_VERSION', 'VERSION_REQUIRED', 'CONTACT_REQUIRED', 'INVALID_PHONE', 'INVALID_URL', 'UNKNOWN_SOCIAL_LINK_KEY',
  'INVALID_AGE_RANGE', 'WORKING_HOURS_INVALID', 'DISABILITY_APPROACH_REQUIRED', 'DISABILITY_TYPES_REQUIRED', 'DISABILITY_OTHER_TEXT_REQUIRED',
  'DISABILITY_INFO_INCONSISTENT', 'KEY_PEOPLE_NOT_ALLOWED', 'UNKNOWN_DISTRICT', 'UNKNOWN_NEIGHBORHOOD', 'LOCATION_OUTSIDE_TURKEY',
  'COORDINATES_INCOMPLETE', 'COORDINATES_REQUIRED', 'COORDINATES_OUTSIDE_DISTRICT', 'ADDRESS_REQUIRED', 'ACCESSIBILITY_INCOMPLETE',
  'INVALID_TRANSIT_SOURCE', 'LOCATION_LIMIT_REACHED', 'TRANSIT_STOP_LIMIT_REACHED', 'LOCATION_IN_USE', 'LOCATION_NOT_FOUND',
  'TRANSIT_STOP_NOT_FOUND', 'PROVIDER_NOT_FOUND', 'NO_PROVIDER', 'MEMBER_NOT_FOUND', 'INVITATION_NOT_FOUND', 'LAST_OWNER',
  'TOO_MANY_INVITATIONS', 'PLAN_LIMIT_REACHED', 'ALREADY_PROVIDER_MEMBER', 'INVALID_INVITATION', 'INVITATION_EMAIL_MISMATCH',
  'REAUTHENTICATION_REQUIRED', 'REAUTHENTICATION_FAILED', 'INVALID_OR_EXPIRED_CODE', 'PASSWORD_REAUTH_REQUIRED', 'CODE_COOLDOWN',
  'GEOCODER_UNAVAILABLE', 'GEOCODER_BUSY', 'FILE_REQUIRED', 'INVALID_IMAGE',
  'IMAGE_TOO_LARGE', 'FILE_TOO_LARGE', 'UNSUPPORTED_IMAGE_TYPE', 'IMAGE_NOT_FOUND', 'IMAGE_STORAGE_FAILED', 'IMAGES_NOT_CONFIGURED',
  'IMAGE_PROCESSING_BUSY',
  // Courses (doc 16)
  'COURSE_NOT_FOUND', 'PROVIDER_INCOMPLETE', 'COURSE_ON_ADMIN_HOLD', 'INVALID_COURSE_STATE', 'COURSE_ARCHIVED', 'COURSE_HAS_APPLICATIONS',
  'MEMBERSHIP_REQUIRED', 'INVALID_BRANCH', 'UNKNOWN_BRANCH', 'TYPE_BRANCH_MISMATCH', 'SUB_BRANCH_MISMATCH', 'LOCATION_REQUIRED',
  'UNKNOWN_LOCATION', 'LOCATION_MODE_MISMATCH', 'LOCATION_MODE_NOT_ALLOWED', 'TRYOUT_SPORTS_ONLY', 'GENDER_SPORTS_ONLY',
  'PARA_SPORTS_ONLY', 'HEALTH_REPORT_SPORTS_ONLY', 'GRADES_EDUCATION_ONLY', 'GRADES_REQUIRED', 'GRADES_INCONSISTENT',
  'INVALID_GRADE_RANGE', 'AGE_REQUIRED', 'AGE_NOT_FOR_EDUCATION', 'PERIOD_DATES_REQUIRED', 'PERIOD_DATES_NOT_ALLOWED',
  'INVALID_DATE_RANGE', 'INVALID_SCHEDULE', 'SCHEDULE_OVERLAP', 'PRICE_REQUIRED', 'PRICE_INCONSISTENT', 'BILLING_PERIOD_REQUIRED',
  'UNSUPPORTED_CURRENCY', 'EQUIPMENT_INCONSISTENT', 'EQUIPMENT_METHOD_REQUIRED', 'EQUIPMENT_DESCRIPTION_REQUIRED',
  'OTHER_FEES_REQUIRED', 'OTHER_FEES_INCONSISTENT', 'INVALID_DISCOUNT', 'DISCOUNT_INCONSISTENT', 'DISCOUNT_ON_FREE_COURSE',
]

/** The codes of the student, enrolment and join code screens (API docs 30 and 31). */
const STUDENT_CODES = [
  'PLAN_FEATURE_NOT_INCLUDED', 'STUDENT_NOT_FOUND', 'ENROLMENT_NOT_FOUND', 'INVALID_BIRTH_DATE', 'GUARDIAN_REQUIRED', 'STUDENT_CONTACT_ADULT_ONLY',
  'AGE_OUT_OF_RANGE', 'GENDER_REQUIRED', 'GENDER_MISMATCH', 'GRADE_REQUIRED', 'GRADE_OUT_OF_RANGE', 'INVALID_START_DATE', 'INVALID_END_DATE',
  'INVALID_FIRST_DUES_PERIOD', 'PERSONAL_AMOUNT_ON_FREE_COURSE', 'COURSE_FULL', 'NO_ACTIVE_DISCOUNT', 'ALREADY_ENROLLED', 'STUDENT_PASSIVE',
  'ENROLMENT_ALREADY_ENDED', 'ENROLMENT_FROM_APPLICATION', 'STUDENT_HAS_APPLICATION_ENROLMENTS', 'STUDENT_FROM_APPLICATION', 'STUDENT_NOT_MANUAL',
  'COURSE_HAS_STUDENTS', 'STUDENT_HAS_EQUIPMENT_OUT', 'JOIN_CODE_NOT_FOUND', 'JOIN_NOT_FOUND', 'JOIN_NOT_PENDING', 'JOIN_CODE_EXPIRY_INVALID',
  'JOIN_CODE_EXPIRY_TOO_FAR', 'JOIN_CODE_UNAVAILABLE', 'STUDENT_LINKED_TO_OTHER_ACCOUNT',
  // already mapped for other screens, used here too
  'FORBIDDEN', 'VALIDATION_FAILED', 'INVALID_REQUEST', 'STALE_VERSION', 'INVALID_PHONE', 'COURSE_NOT_FOUND', 'COURSE_ARCHIVED',
]

/** The codes of the Yoklama screens (API doc 32 section 6) that are not mapped for other screens. */
const ATTENDANCE_CODES = [
  'ATTENDANCE_TIME_INVALID', 'STUDENT_NOT_ENROLLED', 'ATTENDANCE_DUPLICATE_STUDENT', 'INVALID_PERIOD', 'EXPORT_RANGE_INVALID', 'EXPORT_TOO_LARGE',
  'KVKK_ACKNOWLEDGEMENT_REQUIRED', 'ATTENDANCE_NOT_FOUND', 'ATTENDANCE_ALREADY_EXISTS',
  // already mapped for other screens, used here too
  'VALIDATION_FAILED', 'INVALID_REQUEST', 'UNAUTHENTICATED', 'FORBIDDEN', 'PLAN_FEATURE_NOT_INCLUDED', 'COURSE_NOT_FOUND', 'PROVIDER_NOT_FOUND',
  'STALE_VERSION', 'TOO_MANY_REQUESTS',
]

/** The codes of the branch interests page (API doc 17). */
const INTEREST_CODES = ['VALIDATION_FAILED', 'UNKNOWN_BRANCH', 'INTERESTS_FOR_USERS_ONLY', 'FORBIDDEN', 'TOO_MANY_REQUESTS']

describe('error codes of the interests page', () => {
  it('each has our own text in Turkish and English, and English never says Kurum', () => {
    for (const c of INTEREST_CODES) {
      expect(tr.errors.byCode[c], c).toBeTruthy()
      expect(en.errors.byCode[c], c).toBeTruthy()
      expect(en.errors.byCode[c], c).not.toMatch(/kurum/i)
    }
  })
})

describe('error codes of the Yoklama screens', () => {
  it('each has our own text in Turkish and English', () => {
    for (const c of ATTENDANCE_CODES) {
      expect(tr.errors.byCode[c], c).toBeTruthy()
      expect(en.errors.byCode[c], c).toBeTruthy()
    }
  })

  it('English never says Kurum', () => {
    const all = JSON.stringify(en.attendance) + ATTENDANCE_CODES.map((c) => en.errors.byCode[c]).join(' ')
    expect(all).not.toMatch(/Kurum/)
  })

  it('Turkish uses no dot separator in the new texts', () => {
    expect(JSON.stringify(tr.attendance)).not.toContain('·')
  })

  it('the export and plan codes are said in words, never with the server text', () => {
    setLang('tr')
    for (const code of ['EXPORT_RANGE_INVALID', 'EXPORT_TOO_LARGE', 'KVKK_ACKNOWLEDGEMENT_REQUIRED', 'ATTENDANCE_ALREADY_EXISTS']) {
      expect(errorMessage(new ApiError(400, code, 'server text'))).toBe(t.errors.byCode[code])
    }
  })
})

describe('error codes of the student screens', () => {
  it('each has our own text in Turkish and English', () => {
    for (const c of STUDENT_CODES) {
      expect(tr.errors.byCode[c], c).toBeTruthy()
      expect(en.errors.byCode[c], c).toBeTruthy()
    }
  })

  it('the plan code and the discount code are said in words, never with the server text', () => {
    setLang('tr')
    for (const code of ['PLAN_FEATURE_NOT_INCLUDED', 'NO_ACTIVE_DISCOUNT', 'STUDENT_FROM_APPLICATION']) {
      expect(errorMessage(new ApiError(409, code, 'server text'))).toBe(t.errors.byCode[code])
    }
    expect(errorMessage(new ApiError(403, 'PLAN_FEATURE_NOT_INCLUDED', 'x'))).toContain('Profesyonel')
  })

  it('English never says Kurum', () => {
    const all = JSON.stringify(en.students) + STUDENT_CODES.map((c) => en.errors.byCode[c]).join(' ')
    expect(all).not.toMatch(/Kurum/)
  })
})

describe('error codes of the Kurum pages', () => {
  it('each has our own text in Turkish and English', () => {
    for (const c of CODES) {
      expect(tr.errors.byCode[c], c).toBeTruthy()
      expect(en.errors.byCode[c], c).toBeTruthy()
    }
  })

  it('errorMessage shows our text for the code, never the server message', () => {
    setLang('tr')
    for (const code of ['LAST_OWNER', 'LOCATION_IN_USE', 'OWNER_ONLY', 'STALE_VERSION', 'COORDINATES_REQUIRED']) {
      expect(errorMessage(new ApiError(409, code, 'server text <b>x</b>'))).toBe(t.errors.byCode[code])
    }
    expect(errorMessage(new ApiError(409, 'LAST_OWNER', 'server text'))).not.toContain('server text')
  })

  it('an unknown code falls back to the generic text', () => {
    setLang('tr')
    expect(errorMessage(new ApiError(500, 'SOMETHING_NEW', 'x'))).toBe(t.errors.generic)
  })
})

/** The codes of adding a student with courses (API doc 30). */
const STUDENT_COURSE_CODES = ['DUPLICATE_COURSE', 'TOO_MANY_COURSES']

/** The codes of the Aidat screens (API doc 33 section 13). */
const DUES_CODES = [
  'DUES_COURSE_FREE', 'DUES_PERIOD_REQUIRED', 'DUES_PERIOD_INVALID', 'DUES_PAID_ON_INVALID', 'DUES_DUPLICATE_STUDENT', 'DUES_DUPLICATE_PERIOD',
  'DUES_NOT_FOUND', 'DUES_ALREADY_RECORDED', 'DUES_CANCELLED', 'DUES_REMINDER_MONTHLY_ONLY', 'DUES_WINDOW_ONE_TIME_ONLY',
  // already mapped for other screens, used here too
  'STUDENT_NOT_ENROLLED', 'PERSONAL_AMOUNT_ON_FREE_COURSE', 'INVALID_PERIOD', 'EXPORT_RANGE_INVALID', 'EXPORT_TOO_LARGE',
  'KVKK_ACKNOWLEDGEMENT_REQUIRED', 'VALIDATION_FAILED', 'INVALID_REQUEST', 'UNAUTHENTICATED', 'FORBIDDEN', 'PLAN_FEATURE_NOT_INCLUDED',
  'COURSE_NOT_FOUND', 'STUDENT_NOT_FOUND', 'PROVIDER_NOT_FOUND', 'STALE_VERSION', 'NO_ACTIVE_DISCOUNT', 'TOO_MANY_REQUESTS',
]

/** Kursbul only records: nothing in the Aidat texts looks like a receipt, an invoice or an invitation to pay. */
const FORBIDDEN_WORDS = /makbuz|fatura|receipt|invoice|ödeme yap|odeme yap|pay now|\böde\b|\bpay\b/i

describe('error codes of adding a student with courses', () => {
  it('each code has our own text in Turkish and English, and English never says Kurum', () => {
    for (const c of STUDENT_COURSE_CODES) {
      expect(tr.errors.byCode[c], c).toBeTruthy()
      expect(en.errors.byCode[c], c).toBeTruthy()
      expect(en.errors.byCode[c]).not.toMatch(/Kurum/)
    }
  })
})

describe('error codes and texts of the Aidat screens', () => {
  it('each code has our own text in Turkish and English', () => {
    for (const c of DUES_CODES) {
      expect(tr.errors.byCode[c], c).toBeTruthy()
      expect(en.errors.byCode[c], c).toBeTruthy()
    }
  })

  it('the Aidat page never reads like a debt or a charge (Kursbul only records)', () => {
    const texts = JSON.stringify(tr.dues.page) + JSON.stringify(en.dues.page)
    expect(texts).not.toMatch(FORBIDDEN_WORDS)
    expect(texts).not.toMatch(/borç|debt|alacak|tahsil|ceza|penalty|fee/i)
  })

  it('English never says Kurum and Turkish has no dot separator', () => {
    const all = JSON.stringify(en.dues) + DUES_CODES.map((c) => en.errors.byCode[c]).join(' ')
    expect(all).not.toMatch(/Kurum/)
    expect(JSON.stringify(tr.dues)).not.toContain('·')
    expect(JSON.stringify(en.dues)).not.toContain('·')
  })

  it('never says makbuz, fatura, receipt, invoice, "öde" or "pay"', () => {
    const texts = [
      JSON.stringify(tr.dues), JSON.stringify(en.dues), tr.status.paid, tr.status.notRecorded, tr.status.cancelled, en.status.paid, en.status.notRecorded,
      en.status.cancelled, tr.courses.tabs.dues, en.courses.tabs.dues, tr.panel.dues, en.panel.dues,
      ...DUES_CODES.map((c) => tr.errors.byCode[c]), ...DUES_CODES.map((c) => en.errors.byCode[c]),
    ]
    for (const text of texts) expect(text, text).not.toMatch(FORBIDDEN_WORDS)
    // the functions with their arguments filled in, too
    const spoken = [tr.dues.row.paidOn('1 Aralık 2026'), tr.dues.entry.saved(2, 3), en.dues.entry.saved(2, 3), tr.dues.entry.periodPaid('Aralık 2026', '1 Aralık 2026'), en.dues.entry.periodPaid('December 2026', '1 December 2026')]
    for (const text of spoken) expect(text).not.toMatch(FORBIDDEN_WORDS)
  })

  it('says ödeme, Ödendi, Ödenmedi: "kaydı yok" read as if the student were not registered (owner, 2026-12-27)', () => {
    expect(tr.status.paid).toBe('Ödendi')
    expect(tr.status.notRecorded).toBe('Ödenmedi')
    expect(tr.dues.entry.onlyUnpaid).toBe('Yalnızca ödenmeyenler')
    expect(tr.dues.record.confirmText).toBe('Ödeme iptal edilir; geçmişte görünmeye devam eder.')
    expect(JSON.stringify(tr.dues)).not.toMatch(/kaydı (yok|olmayan)/i)
  })

  it('says the codes in words, never with the server text', () => {
    setLang('tr')
    for (const code of ['DUES_COURSE_FREE', 'DUES_ALREADY_RECORDED', 'DUES_CANCELLED', 'DUES_PERIOD_INVALID']) {
      expect(errorMessage(new ApiError(400, code, 'server text'))).toBe(t.errors.byCode[code])
    }
  })
})

/** The codes of the Malzeme screens (API doc 34 section 8). */
const EQUIPMENT_CODES = [
  'EQUIPMENT_NAME_INVALID', 'EQUIPMENT_NOTE_INVALID', 'EQUIPMENT_TOTAL_TOO_LARGE', 'EQUIPMENT_DATE_INVALID', 'EQUIPMENT_DUPLICATE_STUDENT',
  'EQUIPMENT_COURSE_HAS_NO_STUDENTS', 'EQUIPMENT_TOO_MANY_STUDENTS', 'EQUIPMENT_REASON_INVALID', 'EQUIPMENT_DELTA_INVALID',
  'EQUIPMENT_FILE_TYPE_INVALID', 'EQUIPMENT_FILE_UNREADABLE', 'EQUIPMENT_FILE_EMPTY', 'EQUIPMENT_HEADINGS_INVALID', 'EQUIPMENT_TOO_MANY_ROWS',
  'EQUIPMENT_ROW_INVALID', 'EQUIPMENT_DUPLICATE_ROW', 'EQUIPMENT_NOTHING_TO_IMPORT', 'FILE_REQUIRED', 'KVKK_ACKNOWLEDGEMENT_REQUIRED',
  'EXPORT_TOO_LARGE', 'INVALID_PAGE', 'VALIDATION_FAILED', 'INVALID_REQUEST', 'UNAUTHENTICATED', 'FORBIDDEN', 'PLAN_FEATURE_NOT_INCLUDED',
  'EQUIPMENT_NOT_FOUND', 'EQUIPMENT_LOAN_NOT_FOUND', 'STUDENT_NOT_FOUND', 'COURSE_NOT_FOUND', 'PROVIDER_NOT_FOUND', 'EQUIPMENT_ALREADY_EXISTS',
  'EQUIPMENT_NOT_AVAILABLE', 'EQUIPMENT_BELOW_OUT', 'EQUIPMENT_HAS_LOANS', 'EQUIPMENT_LOAN_NOT_RETURNABLE', 'EQUIPMENT_LOAN_ALREADY_RETURNED',
  'EQUIPMENT_RETURN_TOO_MANY', 'EQUIPMENT_STOCK_CHANGED', 'STALE_VERSION', 'STUDENT_HAS_EQUIPMENT_OUT', 'EQUIPMENT_FILE_TOO_LARGE',
  'UNSUPPORTED_MEDIA_TYPE', 'TOO_MANY_REQUESTS',
]

describe('error codes and texts of the Malzeme screens', () => {
  it('each code has our own text in Turkish and English', () => {
    for (const c of EQUIPMENT_CODES) {
      expect(tr.errors.byCode[c], c).toBeTruthy()
      expect(en.errors.byCode[c], c).toBeTruthy()
    }
  })

  it('English never says Kurum and Turkish and English have no dot separator', () => {
    const all = JSON.stringify(en.equipment) + EQUIPMENT_CODES.map((c) => en.errors.byCode[c]).join(' ')
    expect(all).not.toMatch(/Kurum/)
    expect(JSON.stringify(tr.equipment)).not.toContain('·')
    expect(JSON.stringify(en.equipment)).not.toContain('·')
  })

  it('says the codes in words, never with the server text', () => {
    setLang('tr')
    for (const code of ['EQUIPMENT_ALREADY_EXISTS', 'EQUIPMENT_NOT_AVAILABLE', 'EQUIPMENT_HAS_LOANS', 'EQUIPMENT_STOCK_CHANGED', 'EQUIPMENT_FILE_TOO_LARGE']) {
      expect(errorMessage(new ApiError(409, code, 'server text'))).toBe(t.errors.byCode[code])
    }
    expect(errorMessage(new ApiError(409, 'EQUIPMENT_STOCK_CHANGED', 'x'))).toBe('Siz bakarken stok değişti. Yeni hâlini kontrol edip yeniden onaylayın.')
  })

  it('uses the words of the plan: Geri alınacak, Geri alınmayacak, Evet, Hayır, Elle ekleyin', () => {
    expect(tr.equipment.give.returnable).toBe('Geri alınacak')
    expect(tr.equipment.give.notReturnable).toBe('Geri alınmayacak')
    expect(tr.equipment.import.yes).toBe('Evet')
    expect(tr.equipment.import.no).toBe('Hayır')
    expect(tr.equipment.import.manual).toBe('Elle ekleyin')
    expect(tr.equipment.add.exists('Forma', 30)).toBe('Bu malzeme zaten var (Forma, 30 adet). Adedini artırmak ister misiniz?')
    expect(tr.equipment.increase.question('Forma', 30)).toBe('Forma: 30 adet. Kaç adet eklensin?')
    expect(tr.equipment.increase.newTotal(50)).toBe('Yeni toplam: 50')
  })

  it('has the statuses and the English words asked for', () => {
    expect([tr.status.loanOpen, tr.status.loanReturned, tr.status.loanGivenAway, tr.status.overdue]).toEqual(['Öğrencide', 'Geri alındı', 'Geri alınmayacak', 'Gecikti'])
    expect([en.status.loanOpen, en.status.loanReturned, en.status.loanGivenAway, en.status.overdue]).toEqual(['With the student', 'Returned', 'Given for good', 'Overdue'])
    expect([tr.equipment.conditions.SAGLAM, tr.equipment.conditions.HASARLI, tr.equipment.conditions.KAYIP]).toEqual(['Sağlam', 'Hasarlı', 'Kayıp'])
    expect([en.equipment.conditions.SAGLAM, en.equipment.conditions.HASARLI, en.equipment.conditions.KAYIP]).toEqual(['Good', 'Damaged', 'Lost'])
    expect([en.panel.equipment, en.equipment.title, en.equipment.form.name, en.equipment.form.quantity, en.equipment.numbers.total, en.equipment.numbers.out, en.equipment.numbers.available]).toEqual([
      'Equipment', 'Equipment', 'Item type', 'Quantity', 'Total', 'With students', 'In storage',
    ])
    expect([en.equipment.list.give, en.equipment.list.takeBack, en.equipment.list.increase, en.equipment.adjust.title, en.equipment.list.upload]).toEqual([
      'Give out', 'Take back', 'Add quantity', 'Correct the count', 'Upload from Excel',
    ])
    const reasons = ['PURCHASED', 'EXCEL_IMPORT', 'LOST', 'DAMAGED', 'COUNT_CORRECTION', 'GIVEN_AWAY', 'LOST_ON_RETURN']
    for (const r of reasons) {
      expect(tr.equipment.reasons[r], r).toBeTruthy()
      expect(en.equipment.reasons[r], r).toBeTruthy()
    }
  })
})

const APPLICATION_CODES = [
  'SELF_APPLICANT_MISMATCH', 'GRADE_EDUCATION_ONLY', 'GUARDIAN_NOT_ALLOWED', 'GUARDIAN_CONSENT_REQUIRED', 'LEGAL_VERSION_OUTDATED',
  'BODY_MEASURES_SPORTS_ONLY', 'BODY_MEASURES_BOTH_OR_NONE', 'HEALTH_CONSENT_REQUIRED', 'SUPPORT_NEEDS_TEXT_WITHOUT_NEEDS',
  'HEALTH_WARNINGS_NOT_ACKNOWLEDGED', 'TRYOUT_DATE_IN_PAST', 'TRYOUT_NOT_REQUIRED', 'APPLICATION_NOT_FOUND', 'HEALTH_CONSENT_NOT_FOUND',
  'COURSE_NOT_ACCEPTING_APPLICATIONS', 'DUPLICATE_APPLICATION', 'INVALID_STATUS_TRANSITION', 'APPLICATION_LIMIT_REACHED',
]

describe('error codes and texts of the Başvuru screens', () => {
  it('each code has our own text in Turkish and English', () => {
    for (const c of APPLICATION_CODES) {
      expect(tr.errors.byCode[c], c).toBeTruthy()
      expect(en.errors.byCode[c], c).toBeTruthy()
    }
  })

  it('English never says Kurum', () => {
    const all = JSON.stringify(en.apply) + JSON.stringify(en.appView) + JSON.stringify(en.myApps) + JSON.stringify(en.panelApps)
      + APPLICATION_CODES.map((c) => en.errors.byCode[c]).join(' ')
    expect(all).not.toMatch(/Kurum/)
  })

  it('says the codes in words, never with the server text', () => {
    setLang('tr')
    for (const code of APPLICATION_CODES) {
      expect(errorMessage(new ApiError(409, code, 'server text'))).toBe(t.errors.byCode[code])
    }
  })
})
