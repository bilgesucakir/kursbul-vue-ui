import { beforeEach, describe, expect, it } from 'vitest'
import { setLang } from '@/i18n'
import { agesText, branchText, distanceText, placeText, priceView, scheduleSummary, untilText, waitInWords } from './courseText'
import type { PriceFields } from './courseText'

const price = (over: Partial<PriceFields> = {}): PriceFields => ({
  free: false, priceAmount: 1200, billingPeriod: 'MONTHLY', hasActiveDiscount: false, discountType: null, discountValue: null, discountedPriceAmount: null, discountEndsAt: null, ...over,
})

beforeEach(() => setLang('tr'))

describe('price and discount text', () => {
  it('shows the real price with its period', () => {
    expect(priceView(price())).toEqual({ free: false, old: null, now: '1.200 TL', unit: '/ ay', discount: null, until: null })
    expect(priceView(price({ billingPeriod: 'PER_SESSION', priceAmount: 150.5 })).now).toBe('150,50 TL')
    expect(priceView(price({ billingPeriod: 'PER_SESSION' })).unit).toBe('/ ders')
  })

  it('says free in words, and a missing price too', () => {
    expect(priceView(price({ free: true, priceAmount: null })).free).toBe(true)
    expect(priceView(price({ priceAmount: null }))).toMatchObject({ free: false, now: null, old: null })
  })

  it('shows a percent discount: the old price, the new price, "%10 indirim", and the end day', () => {
    const v = priceView(price({ hasActiveDiscount: true, discountType: 'PERCENT', discountValue: 10, discountedPriceAmount: 1080, discountEndsAt: '2027-01-31' }))
    expect(v).toEqual({ free: false, old: '1.200 TL', now: '1.080 TL', unit: '/ ay', discount: '%10 indirim', until: "31 Ocak'a kadar" })
  })

  it('shows an amount discount as "150 TL indirim", and no end line without an end date', () => {
    const v = priceView(price({ hasActiveDiscount: true, discountType: 'AMOUNT', discountValue: 150, discountedPriceAmount: 1050 }))
    expect(v.discount).toBe('150 TL indirim')
    expect(v.until).toBeNull()
  })

  it('does not show a discount that is not active, even if fields are left over', () => {
    const v = priceView(price({ hasActiveDiscount: false, discountType: 'PERCENT', discountValue: 10, discountedPriceAmount: 1080 }))
    expect(v.old).toBeNull()
    expect(v.now).toBe('1.200 TL')
    expect(v.discount).toBeNull()
  })

  it('puts the end day in the right Turkish form for every month, and in English as "until"', () => {
    const forms = ['Ocak\'a', 'Şubat\'a', 'Mart\'a', 'Nisan\'a', 'Mayıs\'a', 'Haziran\'a', 'Temmuz\'a', 'Ağustos\'a', 'Eylül\'e', 'Ekim\'e', 'Kasım\'a', 'Aralık\'a']
    forms.forEach((f, i) => expect(untilText(`2027-${String(i + 1).padStart(2, '0')}-05`)).toBe(`5 ${f} kadar`))
    expect(untilText('bad')).toBeNull()
    expect(untilText(null)).toBeNull()
    setLang('en')
    expect(untilText('2027-01-31')).toBe('until 31 January')
    expect(priceView(price({ hasActiveDiscount: true, discountType: 'PERCENT', discountValue: 12.5, discountedPriceAmount: 1050 })).discount).toBe('12.5% off')
  })
})

describe('distance', () => {
  it('writes kilometres with one decimal and short distances in metres', () => {
    expect(distanceText(1.2)).toBe('1,2 km')
    expect(distanceText(12)).toBe('12 km')
    expect(distanceText(0.4)).toBe('400 m')
    expect(distanceText(null)).toBe('')
    expect(distanceText(-1)).toBe('')
  })
})

describe('schedule summary', () => {
  const slot = (dayOfWeek: number, startTime: string, endTime: string) => ({ dayOfWeek, startTime, endTime })

  it('joins the days that share a time, with full names for one or two days', () => {
    expect(scheduleSummary([slot(4, '17:00:00', '18:00:00'), slot(2, '17:00', '18:00')]).groups).toEqual(['Salı, Perşembe 17:00–18:00'])
  })

  it('uses short day names for three days or more', () => {
    expect(scheduleSummary([slot(1, '09:00', '10:00'), slot(3, '09:00', '10:00'), slot(5, '09:00', '10:00')]).groups).toEqual(['Pzt, Çar, Cum 09:00–10:00'])
  })

  it('shows at most two groups and counts the rest', () => {
    const r = scheduleSummary([slot(1, '09:00', '10:00'), slot(2, '10:00', '11:00'), slot(3, '11:00', '12:00')])
    expect(r.groups).toHaveLength(2)
    expect(r.more).toBe(1)
  })

  it('has nothing to say for no lessons', () => {
    expect(scheduleSummary([])).toEqual({ groups: [], more: 0 })
  })
})

describe('ages, branch, place, waiting', () => {
  const base = { type: 'SPORTS' as const, ageMin: 8, ageMax: 12, gradeMin: null, gradeMax: null, allGradeLevels: false }

  it('writes an age range, an open end and, for Eğitim, the grades', () => {
    expect(agesText(base)).toBe('8–12 yaş')
    expect(agesText({ ...base, ageMax: null, ageMin: 18 })).toBe('18 yaş ve üzeri')
    expect(agesText({ ...base, type: 'EDUCATION', gradeMin: 5, gradeMax: 8 })).toBe('5. sınıf – 8. sınıf')
    expect(agesText({ ...base, type: 'EDUCATION', allGradeLevels: true })).toBe('Tüm sınıf düzeyleri')
    expect(agesText({ ...base, type: 'EDUCATION', gradeMin: 13, gradeMax: 13 })).toBe('Üniversite')
  })

  it('names the branch, or the one the kurum typed', () => {
    expect(branchText({ branch: { id: 1, slug: 'v', nameTr: 'Voleybol', nameEn: 'Volleyball' }, customBranchName: null })).toBe('Voleybol')
    expect(branchText({ branch: null, customBranchName: 'Eskrim' })).toBe('Eskrim')
    setLang('en')
    expect(branchText({ branch: { id: 1, slug: 'v', nameTr: 'Voleybol', nameEn: 'Volleyball' }, customBranchName: null })).toBe('Volleyball')
  })

  it('names the place: the district for a venue, a word for the other modes', () => {
    expect(placeText({ locationMode: 'VENUE', districtName: 'Kadıköy' })).toEqual(['Kadıköy'])
    expect(placeText({ locationMode: 'ONLINE', districtName: null })).toEqual(['Çevrimiçi'])
    expect(placeText({ locationMode: 'CLIENT_HOME', districtName: 'Beşiktaş' })).toEqual(['Öğrencinin evinde', 'Beşiktaş'])
  })

  it('says the waiting time in words', () => {
    expect(waitInWords(30)).toBe('30 saniye')
    expect(waitInWords(61)).toBe('2 dakika')
    expect(waitInWords(null)).toBe('biraz')
    expect(waitInWords(0)).toBe('biraz')
  })
})
