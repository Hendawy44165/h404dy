/**
 * api.ts
 *
 * Shared fetch layer for the storefront. Wraps the Next.js `/api` proxy with
 * CSRF headers, cookie-based sessions, single-flight token refresh, JSON error
 * mapping and typed responses. All service modules build on `apiRequest`.
 */

/**
 * Error thrown for failed or malformed API responses.
 *
 * Carries the optional HTTP status so callers can map auth/permission cases.
 */
export class ApiError extends Error {
  /**
   * @param message - Human-readable (usually Arabic) error message.
   * @param status - HTTP status code associated with the failure, if any.
   */
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/**
 * Reads a cookie value by name from `document.cookie`.
 *
 * Safe on the server: returns null when `document` is unavailable. Falls back
 * to the raw value if URI decoding fails.
 *
 * @param name - Cookie name to look up.
 * @returns The decoded cookie value, or null when absent/unavailable.
 */
export function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  const prefix = `${name}=`
  const part = document.cookie
    .split(';')
    .map((value) => value.trim())
    .find((value) => value.startsWith(prefix))
  if (!part) return null
  const raw = part.slice(prefix.length)
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

/**
 * Builds request headers for an API call.
 *
 * Sets `Accept: application/json`, adds `Content-Type` for bodies when not
 * already set, and attaches the `X-CSRF-Token` header for mutating methods.
 *
 * @param init - Original request init whose headers should be preserved.
 * @returns A new `Headers` instance with defaults and CSRF applied.
 */
function requestHeaders(init?: RequestInit): Headers {
  const headers = new Headers(init?.headers)
  headers.set('Accept', 'application/json')
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const method = (init?.method ?? 'GET').toUpperCase()
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const csrf = readCookie('csrf_token')
    if (csrf) headers.set('X-CSRF-Token', csrf)
  }
  return headers
}

let refreshPromise: Promise<boolean> | null = null

/**
 * Performs a session refresh at most once concurrently.
 *
 * Returns a shared promise while a refresh is in flight so parallel 401s do not
 * trigger duplicate refresh calls. Resolves false when no CSRF cookie exists or
 * the refresh request fails.
 *
 * @returns A promise resolving to whether the refresh succeeded.
 */
function refreshSessionOnce(): Promise<boolean> {
  if (refreshPromise) return refreshPromise
  refreshPromise = (async () => {
    const csrf = readCookie('csrf_token')
    if (!csrf) return false
    try {
      const response = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json', 'X-CSRF-Token': csrf },
      })
      return response.ok
    } catch {
      return false
    }
  })()
  void refreshPromise.finally(() => {
    refreshPromise = null
  })
  return refreshPromise
}

/**
 * Refreshes the current auth session (single-flight).
 *
 * @returns A promise resolving to whether the session was refreshed.
 */
export async function refreshAuthSession(): Promise<boolean> {
  return refreshSessionOnce()
}

/**
 * Performs a typed JSON request through the Next.js API proxy.
 *
 * Adds session credentials, JSON headers and CSRF, retries once after a
 * successful session refresh on 401 (except auth endpoints), and converts
 * network/HTTP/parse failures into `ApiError`.
 *
 * @typeParam T - Expected JSON response shape.
 * @param path - Same-origin API path, e.g. `/api/v1/products`.
 * @param init - Optional fetch init (method, body, headers, etc.).
 * @param retryOnUnauthorized - When true, a 401 may trigger one refresh+retry.
 * @returns The parsed JSON response typed as `T`.
 * @throws {ApiError} On network failure, non-OK status, or invalid JSON.
 */
export async function apiRequest<T>(
  path: string,
  init?: RequestInit,
  retryOnUnauthorized = true,
): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      ...init,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: requestHeaders(init),
    })
  } catch {
    throw new ApiError('تعذر الاتصال بالخدمة. تحقق من اتصالك وحاول مرة أخرى.')
  }

  if (
    response.status === 401 &&
    retryOnUnauthorized &&
    !path.startsWith('/api/v1/auth/') &&
    (await refreshSessionOnce())
  ) {
    return apiRequest<T>(path, init, false)
  }

  if (!response.ok) {
    let message = `تعذر إكمال الطلب (${response.status}). حاول مرة أخرى.`
    try {
      const body = (await response.json()) as { detail?: unknown }
      if (typeof body.detail === 'string') message = body.detail
    } catch {
      // Keep the status-based message when the server does not return JSON.
    }
    throw new ApiError(message, response.status)
  }

  try {
    return (await response.json()) as T
  } catch {
    throw new ApiError('استجابة غير صالحة من الخدمة.', response.status)
  }
}
