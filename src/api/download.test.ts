import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, fileNameFromDisposition, setAuthHandlers } from './client'
import { downloadFile } from './download'

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

let clicked: HTMLAnchorElement[] = []

beforeEach(() => {
  clicked = []
  vi.useFakeTimers()
  URL.createObjectURL = vi.fn(() => 'blob:test-1')
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(this: HTMLAnchorElement) {
    clicked.push(this)
  })
  setAuthHandlers({ getAccessToken: async () => 'secret-token', refresh: async () => false })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function stubFetch(res: Response) {
  const f = vi.fn(async () => res)
  vi.stubGlobal('fetch', f)
  return f
}

describe('fileNameFromDisposition', () => {
  it('reads a quoted, a bare and an encoded name', () => {
    expect(fileNameFromDisposition('attachment; filename="kursbul-x-yoklama-2026-03-01.xlsx"')).toBe('kursbul-x-yoklama-2026-03-01.xlsx')
    expect(fileNameFromDisposition('attachment; filename=a.xlsx')).toBe('a.xlsx')
    expect(fileNameFromDisposition("attachment; filename*=UTF-8''kursbul%20a.xlsx")).toBe('kursbul_a.xlsx')
  })

  it('keeps only safe characters and drops folders', () => {
    expect(fileNameFromDisposition('attachment; filename="../../etc/pass wd.xlsx"')).toBe('pass_wd.xlsx')
    expect(fileNameFromDisposition('attachment; filename="..\\x.xlsx"')).toBe('x.xlsx')
    expect(fileNameFromDisposition('attachment; filename=".hidden"')).toBe('hidden')
  })

  it('is null without a name', () => {
    expect(fileNameFromDisposition(null)).toBeNull()
    expect(fileNameFromDisposition('attachment')).toBeNull()
  })
})

describe('downloadFile', () => {
  it('sends the token in the header, never in the address, and saves under the API file name', async () => {
    const f = stubFetch(new Response('xlsx', { status: 200, headers: { 'Content-Type': XLSX, 'Content-Disposition': 'attachment; filename="kursbul-a-yoklama-2026-03-01.xlsx"' } }))
    const name = await downloadFile('/api/v1/x/export?from=2026-03-01&acknowledgeKvkk=true', 'fallback.xlsx')
    expect(name).toBe('kursbul-a-yoklama-2026-03-01.xlsx')

    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).not.toContain('secret-token')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer secret-token')
    expect((init.headers as Record<string, string>).Accept).toBe('*/*')
    expect(init.credentials).toBe('omit')

    expect(clicked).toHaveLength(1)
    expect(clicked[0]!.download).toBe('kursbul-a-yoklama-2026-03-01.xlsx')
    expect(clicked[0]!.href).toContain('blob:test-1') // a temporary address without a token
    expect(document.querySelector('a[download]')).toBeNull() // the link is removed again
  })

  it('revokes the object address after the click, not before', async () => {
    stubFetch(new Response('x', { status: 200 }))
    await downloadFile('/x', 'fallback.xlsx')
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test-1')
  })

  it('uses the fallback name when the API sends none', async () => {
    stubFetch(new Response('x', { status: 200 }))
    await expect(downloadFile('/x', 'fallback.xlsx')).resolves.toBe('fallback.xlsx')
    expect(clicked[0]!.download).toBe('fallback.xlsx')
  })

  it('throws the API error and saves nothing', async () => {
    stubFetch(new Response(JSON.stringify({ code: 'EXPORT_RANGE_INVALID', message: 'm' }), { status: 400, headers: { 'Content-Type': 'application/json' } }))
    await expect(downloadFile('/x', 'f.xlsx')).rejects.toMatchObject({ status: 400, code: 'EXPORT_RANGE_INVALID' })
    expect(clicked).toHaveLength(0)
    expect(URL.createObjectURL).not.toHaveBeenCalled()
  })

  it('reports a 429 with its status', async () => {
    stubFetch(new Response(JSON.stringify({ code: 'TOO_MANY_REQUESTS', message: 'm' }), { status: 429, headers: { 'Retry-After': '60' } }))
    const err = await downloadFile('/x', 'f.xlsx').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect((err as ApiError).status).toBe(429)
    expect((err as ApiError).retryAfter).toBe(60)
  })
})
