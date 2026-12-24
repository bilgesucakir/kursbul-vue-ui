import { describe, expect, it } from 'vitest'
import { countChange, courseRows, genderSlices, percentChange, slices, steps } from './cards'

const N = (o: Partial<Record<'impressions' | 'pageViews' | 'contactTaps' | 'applyStarts' | 'applications', number>> = {}) =>
  ({ impressions: 0, pageViews: 0, contactTaps: 0, applyStarts: 0, applications: 0, ...o }) as never

describe('stats cards', () => {
  it('percent change has no value when the period before was empty, and a minus sign when down', () => {
    expect(percentChange(118, 100)).toEqual({ text: '+%18', down: false })
    expect(percentChange(97, 100)).toEqual({ text: '\u2212%3', down: true })
    expect(percentChange(5, 0)).toBeNull()
    expect(percentChange(100, 100)).toEqual({ text: '%0', down: false })
  })

  it('count change is a plain difference', () => {
    expect(countChange(28, 24)).toEqual({ text: '+4', down: false })
    expect(countChange(2, 3)).toEqual({ text: '\u22121', down: true })
    expect(countChange(3, 3).text).toBe('0')
  })

  it('steps are sized against the first one, with the share that went on', () => {
    const s = steps(N({ impressions: 1000, pageViews: 250, applications: 10 }), 5)
    expect(s.map((x) => x.key)).toEqual(['impressions', 'pageViews', 'applications', 'accepted'])
    expect(s.map((x) => x.width)).toEqual([100, 25, 2, 2])
    expect(s[0]!.rate).toBeNull()
    expect(s[1]!.rate).toBe(0.25)
    expect(s[3]!.rate).toBe(0.5)
    expect(steps(N(), null)).toHaveLength(3)
    expect(steps(N({ pageViews: 0, applications: 0 }), 0)[2]!.rate).toBeNull()
  })

  it('slices leave out zeros and add up to one', () => {
    const s = slices([{ key: 'a', label: 'A', count: 3, color: 'x' }, { key: 'b', label: 'B', count: 0, color: 'y' }, { key: 'c', label: 'C', count: 1, color: 'z' }])
    expect(s.map((x) => x.key)).toEqual(['a', 'c'])
    expect(s[0]!.share).toBe(0.75)
  })

  it('gender shows nothing when either side is hidden', () => {
    const labels = { male: 'Erkek', female: 'Kadın' }
    expect(genderSlices({ count: 9, suppressed: false }, { count: null, suppressed: true }, labels)).toEqual([])
    expect(genderSlices({ count: 9, suppressed: false }, { count: 6, suppressed: false }, labels).map((x) => x.label)).toEqual(['Kadın', 'Erkek'])
  })

  it('course rows join the funnel and the overview, drop empty courses and sort by views', () => {
    const rows = courseRows(
      [
        { courseId: 'a', name: 'Satranç', current: N({ pageViews: 40, applications: 4 }), previous: N() },
        { courseId: 'b', name: 'Voleybol', current: N({ pageViews: 100, applications: 9 }), previous: N() },
        { courseId: 'c', name: 'Boş', current: N(), previous: N() },
      ],
      [
        { courseId: 'a', name: 'Satranç', applications: 4, acceptedViaApp: 2 },
        { courseId: 'b', name: 'Voleybol', applications: 10, acceptedViaApp: 7 },
        { courseId: 'c', name: 'Boş', applications: 0, acceptedViaApp: 0 },
      ],
    )
    expect(rows.map((r) => r.name)).toEqual(['Voleybol', 'Satranç'])
    expect(rows[0]).toMatchObject({ views: 100, applications: 10, accepted: 7, rate: 0.1 })
    // without the funnel (Başlangıç) there are no views and no rate
    const plain = courseRows(null, [{ courseId: 'a', name: 'Satranç', applications: 4, acceptedViaApp: 2 }])
    expect(plain[0]).toMatchObject({ views: null, rate: null, applications: 4 })
  })
})
