import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError } from './client'

afterEach(() => vi.unstubAllGlobals())

function stubFetch() {
  const fetchMock = vi.fn(async () => new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('api() bodies', () => {
  it('sends JSON with a JSON content type', async () => {
    const f = stubFetch()
    await api('/x', { method: 'POST', body: { a: 1 }, auth: false })
    const init = (f.mock.calls[0] as unknown as [string, RequestInit])[1]
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json')
    expect(init.body).toBe('{"a":1}')
  })

  it('sends a FormData as it is, so the browser adds the multipart boundary', async () => {
    const f = stubFetch()
    const form = new FormData()
    form.append('file', new File(['x'], 'a.png', { type: 'image/png' }))
    await api('/x', { method: 'PUT', body: form, auth: false })
    const init = (f.mock.calls[0] as unknown as [string, RequestInit])[1]
    expect(init.body).toBe(form)
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined()
  })
})

function failWith(status: number, body: unknown) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })))
}

describe('ApiError details', () => {
  it('reads a details object from the error body', async () => {
    failWith(409, { code: 'EQUIPMENT_ALREADY_EXISTS', message: 'x', details: { existing: { id: 'i1', name: 'Forma', totalQuantity: 30 } } })
    const e = await api('/x', { auth: false }).catch((err: unknown) => err)
    expect(e).toBeInstanceOf(ApiError)
    expect((e as ApiError).code).toBe('EQUIPMENT_ALREADY_EXISTS')
    expect((e as ApiError).details).toEqual({ existing: { id: 'i1', name: 'Forma', totalQuantity: 30 } })
  })

  it('is null when there are no details, or when they are not a plain object', async () => {
    for (const body of [{ code: 'A', message: 'x' }, { code: 'A', details: null }, { code: 'A', details: ['x'] }, { code: 'A', details: 'text' }]) {
      failWith(400, body)
      const e = (await api('/x', { auth: false }).catch((err: unknown) => err)) as ApiError
      expect(e.details).toBeNull()
    }
  })

  it('old callers that build an ApiError without details still work', () => {
    const e = new ApiError(429, 'TOO_MANY_REQUESTS', 'x', 5)
    expect(e.retryAfter).toBe(5)
    expect(e.details).toBeNull()
  })
})
