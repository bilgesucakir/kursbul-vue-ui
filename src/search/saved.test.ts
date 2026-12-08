import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/client'
import { accountApi } from '@/api/auth'
import { session } from '@/auth/session'
import { heartMode, savedCourses } from './saved'

vi.mock('@/api/auth', () => ({
  authApi: { refresh: vi.fn(), logout: vi.fn(), login: vi.fn() },
  accountApi: { get: vi.fn(), savedCourseIds: vi.fn(), saveCourse: vi.fn(), unsaveCourse: vi.fn() },
}))

beforeEach(() => {
  vi.clearAllMocks()
  savedCourses.reset()
  session.state.accountId = 'acc-1'
  session.state.accountType = 'USER'
  session.state.emailVerified = true
  vi.mocked(accountApi.savedCourseIds).mockResolvedValue({ courseIds: ['c1', 'c2'] })
  vi.mocked(accountApi.saveCourse).mockResolvedValue(undefined)
  vi.mocked(accountApi.unsaveCourse).mockResolvedValue(undefined)
})

describe('the saved ids', () => {
  it('are read once per visit, even when asked many times', async () => {
    await Promise.all([savedCourses.ensureLoaded(), savedCourses.ensureLoaded()])
    await savedCourses.ensureLoaded()
    expect(accountApi.savedCourseIds).toHaveBeenCalledTimes(1)
    expect(savedCourses.isSaved('c1')).toBe(true)
    expect(savedCourses.isSaved('zzz')).toBe(false)
  })

  it('are kept up to date locally after a save and a removal', async () => {
    await savedCourses.ensureLoaded()
    await savedCourses.save('c9')
    expect(accountApi.saveCourse).toHaveBeenCalledWith('acc-1', 'c9')
    expect(savedCourses.isSaved('c9')).toBe(true)
    await savedCourses.unsave('c1')
    expect(accountApi.unsaveCourse).toHaveBeenCalledWith('acc-1', 'c1')
    expect(savedCourses.isSaved('c1')).toBe(false)
    expect(accountApi.savedCourseIds).toHaveBeenCalledTimes(1)
  })

  it('stay as they were when the API refuses (the error goes to the caller)', async () => {
    await savedCourses.ensureLoaded()
    vi.mocked(accountApi.saveCourse).mockRejectedValue(new ApiError(409, 'SAVED_COURSES_LIMIT', 'x'))
    await expect(savedCourses.save('c9')).rejects.toMatchObject({ code: 'SAVED_COURSES_LIMIT' })
    expect(savedCourses.isSaved('c9')).toBe(false)
  })

  it('never show the ids of another account', async () => {
    await savedCourses.ensureLoaded()
    session.state.accountId = 'acc-2'
    expect(savedCourses.isSaved('c1')).toBe(false)
    vi.mocked(accountApi.savedCourseIds).mockResolvedValue({ courseIds: ['x'] })
    await savedCourses.ensureLoaded()
    expect(savedCourses.isSaved('x')).toBe(true)
    expect(savedCourses.isSaved('c1')).toBe(false)
  })

  it('a failed read is not fatal and is tried again next time', async () => {
    vi.mocked(accountApi.savedCourseIds).mockRejectedValueOnce(new ApiError(500, 'X', 'x'))
    await savedCourses.ensureLoaded()
    expect(savedCourses.isSaved('c1')).toBe(false)
    await savedCourses.ensureLoaded()
    expect(savedCourses.isSaved('c1')).toBe(true)
  })
})

describe('who gets a heart and Başvur', () => {
  it('signed out: leads to sign-in', () => {
    session.state.accountId = null
    session.state.accountType = null
    expect(heartMode.value).toBe('login')
  })

  it('signed in but the account type is not known yet: wait', () => {
    session.state.accountType = null
    expect(heartMode.value).toBe('wait')
  })

  it('a provider manager (or an admin): none', () => {
    session.state.accountType = 'PROVIDER_MANAGER'
    expect(heartMode.value).toBe('none')
    session.state.accountType = 'ADMIN'
    expect(heartMode.value).toBe('none')
  })

  it('a user: verify first, then save', () => {
    session.state.emailVerified = false
    expect(heartMode.value).toBe('verify')
    session.state.emailVerified = true
    expect(heartMode.value).toBe('save')
  })
})
