import { afterEach, describe, expect, it, vi } from 'vitest'
import { accountApi } from '@/api/auth'
import { setAuthHandlers } from '@/api/client'
import { exportFileName, REVOKE_DELAY_MS, saveBlob } from './download'

const TOKEN = 'secret-access-token-123'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('saveBlob', () => {
  it('saves from a temporary object URL and revokes it afterwards', () => {
    const create = vi.fn(() => 'blob:http://localhost/abc-123')
    const revoke = vi.fn()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }))
    const seen: { href: string; download: string }[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      seen.push({ href: this.href, download: this.download })
    })

    vi.useFakeTimers()
    const blob = new Blob(['{}'], { type: 'application/json' })
    saveBlob(blob, 'kursbul-verilerim-2026-12-06.json')

    expect(create).toHaveBeenCalledWith(blob)
    expect(seen).toHaveLength(1)
    expect(seen[0]!.href).toBe('blob:http://localhost/abc-123')
    expect(seen[0]!.download).toBe('kursbul-verilerim-2026-12-06.json')
    expect(revoke).not.toHaveBeenCalled() // still needed while the browser starts the download
    vi.advanceTimersByTime(REVOKE_DELAY_MS)
    vi.useRealTimers()
    expect(revoke).toHaveBeenCalledTimes(1)
    expect(revoke).toHaveBeenCalledWith('blob:http://localhost/abc-123')
    // no link is left behind in the page
    expect(document.querySelector('a[download]')).toBeNull()
  })

  it('names the file like the API does', () => {
    expect(exportFileName(new Date(2026, 11, 6))).toBe('kursbul-verilerim-2026-12-06.json')
  })
})

describe('data export request', () => {
  it('sends the token in the Authorization header, never in the address', async () => {
    setAuthHandlers({ getAccessToken: async () => TOKEN, refresh: async () => false })
    const fetchMock = vi.fn(async () => new Response('{"formatVersion":1}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const blob = await accountApi.exportData('11111111-2222-3333-4444-555555555555')

    expect(await blob.text()).toBe('{"formatVersion":1}')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toContain('/api/v1/accounts/11111111-2222-3333-4444-555555555555/data-export')
    expect(url).not.toContain(TOKEN)
    expect(url).not.toContain('?')
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`)
  })
})
