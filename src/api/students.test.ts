import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from './client'
import { courseJoinApi } from './courseJoins'
import { studentApi, studentAttendanceQuery, studentCountsQuery, studentListQuery } from './students'

// Never a real server: only the wrapper's own function is replaced.
vi.mock('./client', async (original) => ({ ...(await original<typeof import('./client')>()), api: vi.fn() }))

const mockApi = vi.mocked(api)
const P = 'prov-1'

beforeEach(() => {
  mockApi.mockReset()
  mockApi.mockResolvedValue(undefined as never)
})

describe('student endpoints (doc 30)', () => {
  it('lists with the filters in the query and leaves empty ones out', () => {
    expect(studentListQuery({})).toBe('page=0&size=20')
    expect(studentListQuery({ courseId: 'c1', status: 'ACTIVE', source: 'MANUAL', q: 'Ayşe', sort: 'NEWEST', page: 2, size: 5 })).toBe(
      'courseId=c1&status=ACTIVE&source=MANUAL&q=Ay%C5%9Fe&sort=NEWEST&page=2&size=5',
    )
  })

  it('uses provider and student ids in the path, never a /me address', async () => {
    await studentApi.get(P, 's/1')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/students/s%2F1`)
    await studentApi.setStatus(P, 's1', 'PASSIVE')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/students/s1/status`, { method: 'POST', body: { status: 'PASSIVE' } })
    await studentApi.remove(P, 's1')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/students/s1`, { method: 'DELETE' })
    for (const [path] of mockApi.mock.calls) expect(path).not.toContain('/me')
  })

  it('enrols with the kept-discount flag and edits an enrolment as a full replace', async () => {
    await studentApi.enrol(P, 's1', { courseId: 'c1', startDate: '2027-01-05', keepDiscountedPrice: true })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/students/s1/enrolments`, {
      method: 'POST',
      body: { courseId: 'c1', startDate: '2027-01-05', keepDiscountedPrice: true },
    })
    await studentApi.updateEnrolment(P, 's1', 'e1', { startDate: '2027-01-05', firstDuesPeriodStart: null, personalAmount: null })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/students/s1/enrolments/e1`, {
      method: 'PUT',
      body: { startDate: '2027-01-05', firstDuesPeriodStart: null, personalAmount: null },
    })
  })

  it('ends an enrolment with or without a date', async () => {
    await studentApi.endEnrolment(P, 's1', 'e1')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/students/s1/enrolments/e1/end`, { method: 'POST' })
    await studentApi.endEnrolment(P, 's1', 'e1', '2026-12-01')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/students/s1/enrolments/e1/end`, { method: 'POST', body: { endDate: '2026-12-01' } })
  })
})

describe('join code endpoints (doc 31)', () => {
  it('reads, saves and renews the code of a course', async () => {
    await courseJoinApi.getCode(P, 'c1')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/courses/c1/join-code`)
    await courseJoinApi.saveCode(P, 'c1', { expiresAt: '2027-01-01T20:59:00.000Z', enabled: true })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/courses/c1/join-code`, {
      method: 'PUT',
      body: { expiresAt: '2027-01-01T20:59:00.000Z', enabled: true },
    })
    await courseJoinApi.renewCode(P, 'c1')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/courses/c1/join-code/renew`, { method: 'POST' })
  })

  it('lists pending joins of a course, accepts with the flag and rejects with an optional reason', async () => {
    await courseJoinApi.list(P, { courseId: 'c1', status: 'PENDING', size: 50 })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/course-joins?courseId=c1&status=PENDING&page=0&size=50`)
    await courseJoinApi.accept(P, 'j1', { studentId: 's1', keepDiscountedPrice: true })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/course-joins/j1/accept`, { method: 'POST', body: { studentId: 's1', keepDiscountedPrice: true } })
    await courseJoinApi.reject(P, 'j1')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/course-joins/j1/reject`, { method: 'POST', body: {} })
    await courseJoinApi.reject(P, 'j1', 'Kurs dolu')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/course-joins/j1/reject`, { method: 'POST', body: { reason: 'Kurs dolu' } })
  })
})

describe('student counts, attendance and create with courses (docs 30 and 32)', () => {
  it('counts with the list filters but never a status, sort or page', async () => {
    expect(studentCountsQuery({})).toBe('')
    expect(studentCountsQuery({ courseId: 'c1', source: 'JOIN_CODE', appliedViaApp: false, q: 'Ayşe' })).toBe('courseId=c1&source=JOIN_CODE&appliedViaApp=false&q=Ay%C5%9Fe')
    await studentApi.counts(P)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/students/counts`)
    await studentApi.counts(P, { courseId: 'c1', q: 'ay' })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/students/counts?courseId=c1&q=ay`)
  })

  it('sends appliedViaApp in the list only when it is chosen', () => {
    expect(studentListQuery({ appliedViaApp: true })).toBe('appliedViaApp=true&page=0&size=20')
    expect(studentListQuery({ appliedViaApp: false })).toBe('appliedViaApp=false&page=0&size=20')
  })

  it('reads the attendance of one student with its filters, in the path of the provider and the student', async () => {
    expect(studentAttendanceQuery({})).toBe('page=0&size=20')
    expect(studentAttendanceQuery({ courseId: 'c1', from: '2026-03-01', to: '2026-03-31', page: 2, size: 10 })).toBe('courseId=c1&from=2026-03-01&to=2026-03-31&page=2&size=10')
    await studentApi.attendance(P, 's/1', { courseId: 'c1' })
    const path = mockApi.mock.calls.at(-1)![0] as string
    expect(path).toBe(`/api/v1/providers/${P}/students/s%2F1/attendance?courseId=c1&page=0&size=20`)
    expect(path).not.toContain('/me')
  })

  it('creates with courses (one entry per course) in a single request', async () => {
    await studentApi.create(P, { firstName: 'Ali', lastName: 'Kaya', birthDate: '1990-01-01', courses: [{ courseId: 'c1' }, { courseId: 'c2', startDate: '2027-01-05', keepDiscountedPrice: true }] } as never)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/students`, {
      method: 'POST',
      body: expect.objectContaining({ courses: [{ courseId: 'c1' }, { courseId: 'c2', startDate: '2027-01-05', keepDiscountedPrice: true }] }),
    })
  })
})
