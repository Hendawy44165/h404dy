/**
 * api.ts
 *
 * Shared fetch layer for the storefront. Wraps the Next.js `/api` proxy with
 * CSRF headers, cookie-based sessions, JSON error mapping and typed responses.
 * Session refresh and guest fallback are handled server-side by `proxy.ts`;
 * this module only reports when a guest fallback reached the browser.
 */

import { SESSION_RECOVERED_GUEST, SESSION_RECOVERED_HEADER } from '@/lib/sessionContract'
import { emitSessionRecovered } from './sessionEvents'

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

/**
 * Performs a typed JSON request through the Next.js API proxy.
 *
 * Adds session credentials, JSON headers and CSRF, and converts
 * network/HTTP/parse failures into `ApiError`. Refresh and guest recovery are
 * owned by `proxy.ts`; a guest fallback is reported as a session event.
 *
 * @typeParam T - Expected JSON response shape.
 * @param path - Same-origin API path, e.g. `/api/v1/products`.
 * @param init - Optional fetch init (method, body, headers, etc.).
 * @returns The parsed JSON response typed as `T`.
 * @throws {ApiError} On network failure, non-OK status, or invalid JSON.
 */
export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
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

  if (response.headers.get(SESSION_RECOVERED_HEADER) === SESSION_RECOVERED_GUEST) {
    emitSessionRecovered()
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
