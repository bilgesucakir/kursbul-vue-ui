/**
 * The course page's read view (docs/admin-panel.md 2 "Show everything"): every field of the course and every selected option,
 * grouped like the kurum's own form, empty values as "–". Plain text only (the view prints it with {{ }}).
 */
import type { Course, ProviderLocation } from '@/api/types'
import { formatDateTime, formatDay, formatLira } from '@/format'
import { lang, t } from '@/i18n'
import { shortTime } from '@/panel/courseForm'

export interface FactSection {
  key: string
  title: string
  rows: [label: string, value: string][]
}

export function courseSections(c: Course, locations: readonly ProviderLocation[] | null): FactSection[] {
  const none = t.admin.none
  const f = t.courses.fields
  const v = (x: string | number | null | undefined): string => (x === null || x === undefined || x === '' ? none : String(x))
  const yn = (x: boolean | null | undefined): string => (x === null || x === undefined ? none : x ? t.admin.yes : t.admin.no)
  const named = (r: { nameTr: string; nameEn: string }): string => (lang.value === 'en' ? r.nameEn : r.nameTr)
  const date = (x: string | null): string => (x ? formatDay(x) || x : none)
  const venue = c.locationId ? locations?.find((l) => l.id === c.locationId) : null
  const venueText = venue ? [venue.label || t.provider.locations.unnamed, venue.districtName].filter(Boolean).join(' · ') : c.locationId ? c.locationId : none
  const slots = c.scheduleSlots.length
    ? c.scheduleSlots.map((s) => `${t.courses.days[s.dayOfWeek - 1] ?? s.dayOfWeek} ${shortTime(s.startTime)}–${shortTime(s.endTime)}`).join('; ')
    : none
  const ages = c.allGradeLevels
    ? t.courses.allGrades
    : c.gradeMin !== null || c.gradeMax !== null
      ? `${c.gradeMin !== null ? t.courses.grade(c.gradeMin) : none} – ${c.gradeMax !== null ? t.courses.grade(c.gradeMax) : none}`
      : none

  return [
    {
      key: 'basics',
      title: t.courses.section.basics,
      rows: [
        [f.name!, v(c.name)],
        [f.type!, t.courses.types[c.type] ?? c.type],
        [f.lessonFormat!, t.courses.formats[c.lessonFormat] ?? c.lessonFormat],
        [f.description!, v(c.description)],
        [t.adminRecords.course.status, t.admin.reports.courseStatuses[c.status] ?? c.status],
        [t.adminRecords.course.accepting, yn(c.acceptingApplications)],
        [t.adminRecords.course.published, c.publishedAt ? formatDateTime(c.publishedAt) : none],
        [t.adminRecords.course.created, formatDateTime(c.createdAt)],
        [t.adminRecords.course.updated, formatDateTime(c.updatedAt)],
      ],
    },
    {
      key: 'branch',
      title: t.courses.section.branch,
      rows: [
        [f.branch!, c.branch ? named(c.branch) : v(c.customBranchName)],
        [f.customBranchName!, v(c.branch ? null : c.customBranchName)],
        [f.subBranchIds!, c.subBranches.length ? c.subBranches.map(named).join(', ') : none],
        [f.para!, yn(c.para)],
      ],
    },
    {
      key: 'place',
      title: t.courses.section.place,
      rows: [
        [f.locationMode!, t.courses.placeModes[c.locationMode] ?? c.locationMode],
        [f.locationId!, c.locationMode === 'VENUE' ? venueText : none],
      ],
    },
    {
      key: 'who',
      title: t.courses.section.who,
      rows: [
        [f.gender!, t.courses.genders[c.gender] ?? c.gender],
        [t.courses.ageMin, v(c.ageMin)],
        [t.courses.ageMax, v(c.ageMax)],
        [t.courses.gradeRange, ages],
        [f.level!, c.level ? (t.courses.levels[c.level] ?? c.level) : none],
        [f.freeTrial!, yn(c.freeTrial)],
        [f.tryoutRequired!, yn(c.tryoutRequired)],
        [f.healthReportRequired!, yn(c.healthReportRequired)],
      ],
    },
    {
      key: 'access',
      title: t.courses.section.access,
      rows: [
        [f.disabilityApproach!, t.courses.approaches[c.disabilityApproach] ?? c.disabilityApproach],
        [f.disabilityTypes!, c.disabilityTypes.length ? c.disabilityTypes.map((x) => t.provider.info.disabilityTypeLabels[x] ?? x).join(', ') : none],
        [f.disabilityOtherText!, v(c.disabilityOtherText)],
        [f.adaptationsText!, v(c.adaptationsText)],
        [f.companionAllowed!, yn(c.companionAllowed)],
        [f.healthWarnings!, v(c.healthWarnings)],
      ],
    },
    {
      key: 'instructors',
      title: t.courses.section.instructors,
      rows: [
        [f.instructorCount!, v(c.instructorCount)],
        [f.instructorNames!, v(c.instructorNames)],
      ],
    },
    {
      key: 'period',
      title: t.courses.section.period,
      rows: [
        [f.periodType!, t.courses.periodShort[c.periodType] ?? c.periodType],
        [f.startDate!, date(c.startDate)],
        [f.endDate!, date(c.endDate)],
        [f.slots!, slots],
        [f.capacity!, v(c.capacity)],
      ],
    },
    {
      key: 'price',
      title: t.courses.section.price,
      rows: [
        [t.courses.isFree, c.free ? t.courses.freeYes : t.courses.freeNo],
        [f.priceAmount!, c.priceAmount !== null ? formatLira(c.priceAmount) : none],
        [f.billingPeriod!, c.billingPeriod ? (t.courses.billings[c.billingPeriod] ?? c.billingPeriod) : none],
        [f.priceNotes!, v(c.priceNotes)],
      ],
    },
    {
      key: 'discount',
      title: t.courses.section.discount,
      rows: [
        [t.courses.fields.discountChoice!, t.courses.discountChoices[c.discountType ?? 'NONE'] ?? none],
        [f.discountValue!, c.discountValue !== null ? (c.discountType === 'PERCENT' ? `%${c.discountValue}` : formatLira(c.discountValue)) : none],
        [f.discountEndsAt!, date(c.discountEndsAt)],
        [t.courses.newPrice, c.discountedPriceAmount !== null ? formatLira(c.discountedPriceAmount) : none],
        [t.adminRecords.course.discountActive, yn(c.hasActiveDiscount)],
      ],
    },
    {
      key: 'equipment',
      title: t.courses.section.equipment,
      rows: [
        [f.equipmentNeeded!, yn(c.equipmentNeeded)],
        [f.equipmentProvided!, yn(c.equipmentProvided)],
        [f.equipmentBuy!, yn(c.equipmentBuy)],
        [f.equipmentRent!, yn(c.equipmentRent)],
        [f.equipmentDescription!, v(c.equipmentDescription)],
        [f.equipmentCostNote!, v(c.equipmentCostNote)],
      ],
    },
    {
      key: 'fees',
      title: t.courses.section.fees,
      rows: [
        [f.hasOtherFees!, yn(c.hasOtherFees)],
        [f.otherFees!, c.otherFees.length ? c.otherFees.join(', ') : none],
      ],
    },
  ]
}
