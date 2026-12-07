/**
 * Small fetch wrapper.
 *  - JSON in and out
 *  - errors become ApiError ({ code, message } body of the API)
 *  - adds the access token
 *  - on 401 it asks the session for ONE refresh, then retries the request once.
 *    Parallel 401s share the same refresh (the sharing lives in the session).
 * It does not import the session: the session registers itself with setAuthHandlers().
 */

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')

/** base + path with exactly one slash between them. Empty base = same origin (dev proxy). */
export function apiUrl(path: string): string {
  return `${BASE_URL}/${path.replace(/^\/+/, '')}`
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  /** Seconds, from the Retry-After header (429 / 503), if present. */
  readonly retryAfter: number | null

  constructor(status: number, code: string, message: string, retryAfter: number | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
  }
}

export interface AuthHandlers {
  /** Returns a usable access token (refreshing it first if it is about to expire), or null. */
  getAccessToken(): Promise<string | null>
  /** Tries to get a new token pair. Must share one in-flight refresh. true = success. */
  refresh(): Promise<boolean>
}

let handlers: AuthHandlers | null = null

export function setAuthHandlers(h: AuthHandlers): void {
  handlers = h
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  /** JSON-encoded, except a FormData (file upload), which is sent as multipart. */
  body?: unknown
  /** false for public endpoints (login, register...): no token, no refresh retry. Default true. */
  auth?: boolean
}

async function send(path: string, opts: RequestOptions, token: string | null): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  // A FormData body (image upload) sets its own multipart Content-Type with the boundary; everything else is JSON.
  const isForm = typeof FormData !== 'undefined' && opts.body instanceof FormData
  if (opts.body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  try {
    return await fetch(apiUrl(path), {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body),
      credentials: 'omit',
      cache: 'no-store',
    })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Network error')
  }
}

async function toError(res: Response): Promise<ApiError> {
  let code = 'UNKNOWN'
  let message = res.statusText
  try {
    const data: unknown = await res.json()
    if (data && typeof data === 'object') {
      const d = data as { code?: unknown; message?: unknown }
      if (typeof d.code === 'string') code = d.code
      if (typeof d.message === 'string') message = d.message
    }
  } catch {
    // not JSON: keep the defaults
  }
  const ra = Number(res.headers.get('Retry-After'))
  return new ApiError(res.status, code, message, Number.isFinite(ra) && ra > 0 ? ra : null)
}

/** Sends the request with the token, retries once after a refresh, throws ApiError for a non-2xx answer. */
async function request(path: string, opts: RequestOptions): Promise<Response> {
  const useAuth = opts.auth !== false
  let token = useAuth && handlers ? await handlers.getAccessToken() : null
  let res = await send(path, opts, token)

  if (res.status === 401 && useAuth && handlers) {
    if (await handlers.refresh()) {
      token = await handlers.getAccessToken()
      res = await send(path, opts, token) // retried once, never more
    }
  }

  if (!res.ok) throw await toError(res)
  return res
}

export async function api<T = void>(path: string, opts: RequestOptions = {}): Promise<T> {
  const res = await request(path, opts)
  if (res.status === 204) return undefined as T
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

/**
 * GET that returns the body as a Blob (the data export). The token travels in the Authorization header,
 * never in the address; the caller turns the Blob into a file (see src/account/download.ts).
 */
export async function apiBlob(path: string): Promise<Blob> {
  return (await request(path, {})).blob()
}
