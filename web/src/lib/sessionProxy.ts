/**
 * sessionProxy.ts
 *
 * Backend-facing session recovery used by the Next.js Proxy (`src/proxy.ts`).
 *
 * The proxy forwards protected API requests to FastAPI, inspects the real
 * response, and recovers before the browser sees a token failure:
 *
 * 1. valid access token -> return the backend response unchanged;
 * 2. token 401 -> refresh the cookies and retry the original request;
 * 3. refresh rejected or retry still unauthorized -> log out, create a fresh
 *    guest identity, and retry once more as that guest.
 *
 * Cookie and CSRF rotation are preserved on every retried request. Transient
 * refresh failures (network/5xx) never discard the current session.
 */

import {
  SESSION_RECOVERED_GUEST,
  SESSION_RECOVERED_HEADER,
} from './sessionContract'

/** `X-Auth-Reason` value that means "sign in", not "refresh the token". */
export const REGISTERED_REQUIRED = 'REGISTERED_REQUIRED'

const AUTH_COOKIE_NAMES = ['access_token', 'refresh_token', 'csrf_token'] as const
const AUTH_REASON_HEADER = 'x-auth-reason'
const REFRESH_REJECTED_STATUSES = new Set([400, 401, 403])

const AUTHENTICATED_PREFIXES = ['/api/v1/cart', '/api/v1/orders'] as const
const ADMIN_PREFIXES = ['/api/v1/auth/admin'] as const
const AUTHENTICATED_PATHS = new Set(['/api/v1/auth/me'])
const REGISTERED_PATHS = new Set(['/api/v1/checkout'])
const AUTH_MUTATION_PATHS = new Set([
  '/api/v1/auth/guest',
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/refresh',
  '/api/v1/auth/logout',
])

type CookieJar = Map<string, string>

/** Options for {@link forwardWithRecovery}; mainly used by tests. */
export interface ForwardOptions {
  /** Backend origin; defaults to the same resolution as `next.config.ts`. */
  backendOrigin?: string
  /** Fetch implementation; defaults to the global `fetch`. */
  fetchImpl?: typeof fetch
}

/** Result of forwarding a protected request. */
export interface ForwardOutcome {
  /** Response that should be returned to the browser. */
  response: Response
  /** Whether the request ultimately ran as a freshly created guest. */
  recoveredAsGuest: boolean
}

/**
 * Resolve the backend origin exactly like the `/api` rewrite does.
 *
 * @param env - Environment source, injectable for tests.
 * @returns The backend origin without a trailing slash.
 * @throws {Error} When no origin is configured outside development.
 */
export function resolveBackendOrigin(env: NodeJS.ProcessEnv = process.env): string {
  const configured = env.API_BACKEND_ORIGIN?.trim()
  if (configured) return configured.replace(/\/+$/, '')
  if (env.NODE_ENV === 'development') return 'http://127.0.0.1:8000'
  throw new Error('API_BACKEND_ORIGIN must be set when running outside development.')
}

/**
 * Check whether a path requires an access token.
 *
 * @param pathname - The request path, including `/api/v1`.
 * @returns True when the proxy must inspect and possibly recover the request.
 */
export function isProtectedApiPath(pathname: string): boolean {
  const protectedPrefixes = [
    ...AUTHENTICATED_PATHS,
    ...REGISTERED_PATHS,
    ...AUTHENTICATED_PREFIXES,
    ...ADMIN_PREFIXES,
  ]
  return protectedPrefixes.some((prefix) => matchesPrefix(pathname, prefix))
}

/**
 * Check whether a path is an auth mutation that handles its own cookies.
 *
 * @param pathname - The request path, including `/api/v1`.
 * @returns True for guest/login/register/refresh/logout endpoints.
 */
export function isAuthMutationPath(pathname: string): boolean {
  return AUTH_MUTATION_PATHS.has(pathname)
}

function matchesPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`)
}

/**
 * Parse a `Cookie` request header into a mutable cookie jar.
 *
 * @param header - Raw `Cookie` header value, or null.
 * @returns A map of cookie names to decoded values.
 */
export function parseCookieHeader(header: string | null): CookieJar {
  const jar: CookieJar = new Map()
  if (!header) return jar

  for (const part of header.split(';')) {
    const separator = part.indexOf('=')
    if (separator < 1) continue

    const name = part.slice(0, separator).trim()
    const rawValue = part.slice(separator + 1).trim()
    if (!name) continue

    jar.set(name, decodeCookieValue(rawValue))
  }
  return jar
}

/**
 * Serialize a cookie jar into a `Cookie` header value.
 *
 * @param jar - Cookies to serialize.
 * @returns The encoded cookie header, or an empty string for an empty jar.
 */
export function serializeCookies(jar: CookieJar): string {
  return Array.from(jar, ([name, value]) => `${name}=${encodeURIComponent(value)}`).join('; ')
}

/**
 * Apply every `Set-Cookie` header from a response to a cookie jar.
 *
 * Deletions (`Max-Age=0` or an empty value) remove the cookie; additions
 * overwrite existing values. Raw header values are returned so callers can
 * copy them verbatim to the browser response, preserving `HttpOnly`,
 * `Secure`, `SameSite`, `Path`, and `Max-Age`.
 *
 * @param jar - Cookie jar to mutate.
 * @param response - Response whose `Set-Cookie` headers should be applied.
 * @returns The raw `Set-Cookie` header values.
 */
export function applySetCookies(jar: CookieJar, response: Response): string[] {
  const setCookies = getSetCookieHeaders(response)
  for (const header of setCookies) {
    const pair = header.split(';', 1)[0]
    const separator = pair.indexOf('=')
    if (separator < 1) continue

    const name = pair.slice(0, separator).trim()
    const value = pair.slice(separator + 1).trim()
    if (!name) continue

    if (!value || /(?:^|;)\s*max-age\s*=\s*0\s*(?:;|$)/i.test(header)) {
      jar.delete(name)
    } else {
      jar.set(name, decodeCookieValue(value))
    }
  }
  return setCookies
}

/**
 * Return every `Set-Cookie` header, including runtimes without `getSetCookie`.
 *
 * @param response - Response to inspect.
 * @returns One raw header value per cookie.
 */
function getSetCookieHeaders(response: Response): string[] {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] }
  if (typeof headers.getSetCookie === 'function') return headers.getSetCookie()

  const combined = headers.get('set-cookie')
  return combined ? [combined] : []
}

function decodeCookieValue(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/**
 * Decide whether a backend response is a recoverable token failure.
 *
 * @param response - The backend response.
 * @returns True for a 401 that is not the deliberate "register first" signal.
 */
export function isTokenAuthFailure(response: Response): boolean {
  if (response.status !== 401) return false
  const reason = response.headers.get(AUTH_REASON_HEADER)?.trim().toUpperCase()
  return reason !== REGISTERED_REQUIRED
}

function buildForwardHeaders(request: Request, jar: CookieJar): Headers {
  const headers = new Headers(request.headers)
  for (const hopByHop of ['host', 'connection', 'content-length', 'transfer-encoding', 'expect']) {
    headers.delete(hopByHop)
  }

  const cookieHeader = serializeCookies(jar)
  if (cookieHeader) headers.set('cookie', cookieHeader)
  else headers.delete('cookie')

  const csrf = jar.get('csrf_token')
  if (csrf) headers.set('x-csrf-token', csrf)
  else headers.delete('x-csrf-token')

  return headers
}

async function readBody(request: Request, method: string): Promise<ArrayBuffer | undefined> {
  if (method === 'GET' || method === 'HEAD') return undefined
  try {
    return await request.arrayBuffer()
  } catch {
    return undefined
  }
}

function send(
  fetchImpl: typeof fetch,
  url: string,
  method: string,
  headers: Headers,
  body: ArrayBuffer | undefined,
): Promise<Response> {
  return fetchImpl(url, {
    method,
    headers,
    body,
    redirect: 'manual',
    cache: 'no-store',
  })
}

async function callAuthEndpoint(
  fetchImpl: typeof fetch,
  backendOrigin: string,
  path: string,
  jar: CookieJar,
): Promise<Response | null> {
  const headers = new Headers({ Accept: 'application/json' })
  const cookieHeader = serializeCookies(jar)
  if (cookieHeader) headers.set('Cookie', cookieHeader)

  const csrf = jar.get('csrf_token')
  if (csrf) headers.set('X-CSRF-Token', csrf)

  try {
    return await fetchImpl(`${backendOrigin}${path}`, {
      method: 'POST',
      headers,
      redirect: 'manual',
      cache: 'no-store',
    })
  } catch {
    return null
  }
}

/** In-process single-flight refreshes keyed by backend origin and token. */
const refreshFlights = new Map<string, Promise<Response | null>>()

function refreshShared(
  fetchImpl: typeof fetch,
  backendOrigin: string,
  jar: CookieJar,
): Promise<Response | null> {
  const token = jar.get('refresh_token')
  if (!token) return callAuthEndpoint(fetchImpl, backendOrigin, '/api/v1/auth/refresh', jar)

  const key = `${backendOrigin}|${token}`
  const existing = refreshFlights.get(key)
  if (existing) return existing

  const flight = callAuthEndpoint(fetchImpl, backendOrigin, '/api/v1/auth/refresh', jar)
  refreshFlights.set(key, flight)
  void flight.finally(() => refreshFlights.delete(key))
  return flight
}

/**
 * Build the browser-facing response for a backend result.
 *
 * `fetch` decodes the body, so stale `Content-Length`/`Content-Encoding`
 * headers are removed before the body is re-sent. Recovery cookies are added
 * verbatim, and guest fallbacks carry the recovery marker.
 *
 * @param response - Backend response to forward.
 * @param setCookies - Raw `Set-Cookie` headers produced during recovery.
 * @param recoveredAsGuest - Whether a new guest identity was created.
 * @returns A response safe to return from the proxy.
 */
function finalizeResponse(
  response: Response,
  setCookies: string[],
  recoveredAsGuest: boolean,
): Response {
  const headers = new Headers(response.headers)
  // The body is already decoded by fetch; these headers no longer match it.
  headers.delete('content-length')
  headers.delete('content-encoding')
  headers.delete('transfer-encoding')

  for (const cookie of setCookies) headers.append('set-cookie', cookie)
  if (recoveredAsGuest) headers.set(SESSION_RECOVERED_HEADER, SESSION_RECOVERED_GUEST)

  if (response.status === 204 || response.status === 304) {
    return new Response(null, {
      status: response.status,
      statusText: response.statusText,
      headers,
    })
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

/**
 * Forward a protected request to FastAPI and recover an invalid session.
 *
 * @param request - The incoming browser request.
 * @param options - Backend origin and fetch overrides (for tests).
 * @returns The final response plus whether a guest fallback occurred.
 */
export async function forwardWithRecovery(
  request: Request,
  options: ForwardOptions = {},
): Promise<ForwardOutcome> {
  const fetchImpl = options.fetchImpl ?? fetch
  const backendOrigin = (options.backendOrigin ?? resolveBackendOrigin()).replace(/\/+$/, '')
  const url = new URL(request.url)
  const backendUrl = `${backendOrigin}${url.pathname}${url.search}`
  const method = request.method.toUpperCase()

  const body = await readBody(request, method)
  const jar = parseCookieHeader(request.headers.get('cookie'))

  const sendOriginal = (cookies: CookieJar) =>
    send(fetchImpl, backendUrl, method, buildForwardHeaders(request, cookies), body)

  const initial = await sendOriginal(jar)
  if (!isTokenAuthFailure(initial)) {
    return { response: finalizeResponse(initial, [], false), recoveredAsGuest: false }
  }

  const recoveredCookies: string[] = []
  let lastResponse = initial

  const refresh = await refreshShared(fetchImpl, backendOrigin, jar)
  if (refresh && refresh.ok) {
    recoveredCookies.push(...applySetCookies(jar, refresh))

    const retried = await sendOriginal(jar)
    if (!isTokenAuthFailure(retried)) {
      return {
        response: finalizeResponse(retried, recoveredCookies, false),
        recoveredAsGuest: false,
      }
    }
    lastResponse = retried
  } else if (refresh === null) {
    // Network failure: do not discard a possibly valid browser session.
    return { response: finalizeResponse(initial, [], false), recoveredAsGuest: false }
  } else if (!REFRESH_REJECTED_STATUSES.has(refresh.status)) {
    // Transient backend failure (5xx, rate limit, ...): keep the session.
    return { response: finalizeResponse(initial, [], false), recoveredAsGuest: false }
  }

  // Refresh was rejected (or the refreshed token still failed): end the session
  // best-effort, then create a genuinely new guest without forwarding old auth
  // cookies so the guest endpoint cannot resume the previous identity.
  await callAuthEndpoint(fetchImpl, backendOrigin, '/api/v1/auth/logout', jar)

  const guestJar = new Map(jar)
  for (const name of AUTH_COOKIE_NAMES) guestJar.delete(name)

  const guest = await callAuthEndpoint(fetchImpl, backendOrigin, '/api/v1/auth/guest', guestJar)
  if (!guest || !guest.ok) {
    return { response: finalizeResponse(lastResponse, recoveredCookies, false), recoveredAsGuest: false }
  }

  for (const name of AUTH_COOKIE_NAMES) jar.delete(name)
  recoveredCookies.push(...applySetCookies(jar, guest))

  const retried = await sendOriginal(jar)
  return {
    response: finalizeResponse(retried, recoveredCookies, true),
    recoveredAsGuest: true,
  }
}
