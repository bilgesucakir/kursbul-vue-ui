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
  /** The `details` object of the error body (e.g. the existing item of EQUIPMENT_ALREADY_EXISTS), or null when there is none. */
  readonly details: Record<string, unknown> | null

  constructor(
    status: number,
    code: string,
    message: string,
    retryAfter: number | null = null,
    details: Record<string, unknown> | null = null,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
    this.details = details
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
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  /** JSON-encoded, except a FormData (file upload), which is sent as multipart. */
  body?: unknown
  /** false for public endpoints (login, register...): no token, no refresh retry. Default true. */
  auth?: boolean
  /** The Accept header; a file download asks for anything (the default is JSON). */
  accept?: string
}

async function send(path: string, opts: RequestOptions, token: string | null): Promise<Response> {
  const headers: Record<string, string> = { Accept: opts.accept ?? 'application/json' }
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
  let details: Record<string, unknown> | null = null
  try {
    const data: unknown = await res.json()
    if (data && typeof data === 'object') {
      const d = data as { code?: unknown; message?: unknown; details?: unknown }
      if (typeof d.code === 'string') code = d.code
      if (typeof d.message === 'string') message = d.message
      // Only a plain object counts (not an array, not null): it carries numbers and ids for a few codes, never shown as markup.
      if (d.details && typeof d.details === 'object' && !Array.isArray(d.details)) details = d.details as Record<string, unknown>
    }
  } catch {
    // not JSON: keep the defaults
  }
  const ra = Number(res.headers.get('Retry-After'))
  return new ApiError(res.status, code, message, Number.isFinite(ra) && ra > 0 ? ra : null, details)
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

/** The file name a Content-Disposition header suggests, cut down to safe characters; null when there is none. */
export function fileNameFromDisposition(header: string | null): string | null {
  if (!header) return null
  const star = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header)
  const plain = /filename\s*=\s*(?:"([^"]*)"|([^;]+))/i.exec(header)
  let raw = star?.[1] ?? plain?.[1] ?? plain?.[2] ?? ''
  if (star?.[1]) {
    try {
      raw = decodeURIComponent(raw)
    } catch {
      raw = star[1]
    }
  }
  const name = raw.trim().replace(/^.*[\\/]/, '').replace(/[^A-Za-z0-9._-]/g, '_').replace(/^\.+/, '')
  return name ? name.slice(0, 100) : null
}

/**
 * GET that returns a file (an Excel export): the body and the name from Content-Disposition. Like apiBlob the token
 * travels in the Authorization header, never in the address. Asks for any content type (the API's file answers are not JSON).
 */
export async function apiFile(path: string): Promise<{ blob: Blob; fileName: string | null }> {
  const res = await request(path, { accept: '*/*' })
  return { blob: await res.blob(), fileName: fileNameFromDisposition(res.headers.get('Content-Disposition')) }
}
