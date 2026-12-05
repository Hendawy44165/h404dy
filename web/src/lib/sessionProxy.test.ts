// @vitest-environment node

/**
 * sessionProxy.test.ts
 *
 * Unit tests for the proxy-side session recovery state machine: path
 * classification, cookie/CSRF rotation, refresh retry, and guest fallback.
 */

import { describe, expect, it } from 'vitest'
import {
  applySetCookies,
  forwardWithRecovery,
  isAuthMutationPath,
  isProtectedApiPath,
  isTokenAuthFailure,
  parseCookieHeader,
  serializeCookies,
} from './sessionProxy'
import { SESSION_RECOVERED_HEADER } from './sessionContract'

interface Call {
  url: string
  init: RequestInit
}

function fetchMock(responder: (call: Call) => Response | Promise<Response>) {
  const calls: Call[] = []
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const call = { url, init: init ?? {} }
    calls.push(call)
    return responder(call)
  }) as typeof fetch
  return { calls, impl }
}

function jsonResponse(
  status: number,
  options: { reason?: string; setCookies?: string[]; body?: unknown } = {},
): Response {
  const headers = new Headers()
  if (options.reason) headers.set('x-auth-reason', options.reason)
  for (const cookie of options.setCookies ?? []) headers.append('set-cookie', cookie)

  return new Response(options.body === undefined ? null : JSON.stringify(options.body), {
    status,
    headers,
  })
}

function cookieHeader(values: Record<string, string>): string {
  return serializeCookies(new Map(Object.entries(values)))
}

function makeRequest(pathname: string, init: RequestInit = {}): Request {
  return new Request(`https://shop.test${pathname}`, init)
}

function headerValue(call: Call, name: string): string | null {
  return new Headers(call.init.headers).get(name)
}

describe('proxy path classification', () => {
  it('recognizes protected, public, and auth-mutation paths', () => {
    expect(isProtectedApiPath('/api/v1/auth/me')).toBe(true)
    expect(isProtectedApiPath('/api/v1/cart')).toBe(true)
    expect(isProtectedApiPath('/api/v1/cart/items/abc')).toBe(true)
    expect(isProtectedApiPath('/api/v1/orders')).toBe(true)
    expect(isProtectedApiPath('/api/v1/orders/H404DY-1')).toBe(true)
    expect(isProtectedApiPath('/api/v1/checkout')).toBe(true)
    expect(isProtectedApiPath('/api/v1/auth/admin/check')).toBe(true)

    expect(isProtectedApiPath('/api/v1/products')).toBe(false)
    expect(isProtectedApiPath('/api/v1/auth/login')).toBe(false)
    expect(isAuthMutationPath('/api/v1/auth/refresh')).toBe(true)
    expect(isAuthMutationPath('/api/v1/auth/guest')).toBe(true)
    expect(isAuthMutationPath('/api/v1/cart')).toBe(false)
  })
})

describe('cookie handling', () => {
  it('parses and re-serializes cookies, including encoded values', () => {
    const jar = parseCookieHeader('access_token=a.b.c; csrf_token=hello%20world; empty=')

    expect(jar.get('access_token')).toBe('a.b.c')
    expect(jar.get('csrf_token')).toBe('hello world')
    expect(serializeCookies(jar)).toContain('csrf_token=hello%20world')
  })

  it('applies Set-Cookie headers and removes expired cookies', () => {
    const jar = new Map([['access_token', 'old'], ['keep', 'yes']])
    const response = jsonResponse(200, {
      setCookies: [
        'access_token=new; Path=/; HttpOnly',
        'refresh_token=refresh; Path=/; HttpOnly',
        'keep=; Max-Age=0; Path=/',
      ],
    })

    const raw = applySetCookies(jar, response)

    expect(raw).toHaveLength(3)
    expect(jar.get('access_token')).toBe('new')
    expect(jar.get('refresh_token')).toBe('refresh')
    expect(jar.has('keep')).toBe(false)
  })

  it('treats only token 401s as recoverable', async () => {
    expect(isTokenAuthFailure(jsonResponse(401, { reason: 'AUTH_REQUIRED' }))).toBe(true)
    expect(isTokenAuthFailure(jsonResponse(401, { reason: 'REGISTERED_REQUIRED' }))).toBe(false)
    expect(isTokenAuthFailure(jsonResponse(403))).toBe(false)
    expect(isTokenAuthFailure(jsonResponse(200))).toBe(false)
  })
})

describe('forwardWithRecovery', () => {
  it('passes a valid response through without refreshing', async () => {
    const mock = fetchMock(() => jsonResponse(200, { body: { totalItems: 0 } }))
    const request = makeRequest('/api/v1/cart', {
      headers: { cookie: cookieHeader({ access_token: 'good' }) },
    })

    const outcome = await forwardWithRecovery(request, {
      backendOrigin: 'https://api.test',
      fetchImpl: mock.impl,
    })

    expect(mock.calls).toHaveLength(1)
    expect(outcome.recoveredAsGuest).toBe(false)
    expect(outcome.response.status).toBe(200)
    expect(outcome.response.headers.get(SESSION_RECOVERED_HEADER)).toBeNull()
  })

  it('strips stale encoding headers from a decompressed body', async () => {
    const mock = fetchMock(
      () =>
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: {
            'content-type': 'application/json',
            'content-encoding': 'gzip',
            'content-length': '11',
          },
        }),
    )
    const request = makeRequest('/api/v1/cart', {
      headers: { cookie: cookieHeader({ access_token: 'good' }) },
    })

    const outcome = await forwardWithRecovery(request, {
      backendOrigin: 'https://api.test',
      fetchImpl: mock.impl,
    })

    expect(outcome.response.headers.get('content-encoding')).toBeNull()
    expect(outcome.response.headers.get('content-length')).toBeNull()
    expect(await outcome.response.json()).toEqual({ ok: true })
  })

  it('refreshes and retries with the new cookies and CSRF token', async () => {
    const mock = fetchMock((call) => {
      if (call.url.endsWith('/api/v1/auth/refresh')) {
        return jsonResponse(200, {
          setCookies: [
            'access_token=new-access; Path=/; HttpOnly',
            'refresh_token=new-refresh; Path=/; HttpOnly',
            'csrf_token=new-csrf; Path=/',
          ],
        })
      }
      if (headerValue(call, 'cookie')?.includes('access_token=new-access')) {
        return jsonResponse(200, { body: { totalItems: 2 } })
      }
      return jsonResponse(401, { reason: 'AUTH_REQUIRED' })
    })

    const request = makeRequest('/api/v1/cart', {
      headers: {
        cookie: cookieHeader({
          access_token: 'old-access',
          refresh_token: 'old-refresh',
          csrf_token: 'old-csrf',
        }),
      },
    })

    const outcome = await forwardWithRecovery(request, {
      backendOrigin: 'https://api.test',
      fetchImpl: mock.impl,
    })

    expect(mock.calls).toHaveLength(3)
    const retry = mock.calls[2]
    expect(headerValue(retry, 'cookie')).toContain('access_token=new-access')
    expect(headerValue(retry, 'cookie')).toContain('refresh_token=new-refresh')
    expect(headerValue(retry, 'x-csrf-token')).toBe('new-csrf')
    expect(outcome.recoveredAsGuest).toBe(false)
    expect(outcome.response.status).toBe(200)
    expect(outcome.response.headers.getSetCookie().join('|')).toContain('access_token=new-access')
  })

  it('creates a fresh guest when the refreshed token still fails', async () => {
    const mock = fetchMock((call) => {
      if (call.url.endsWith('/api/v1/auth/refresh')) {
        return jsonResponse(200, {
          setCookies: [
            'access_token=new-access; Path=/; HttpOnly',
            'refresh_token=new-refresh; Path=/; HttpOnly',
            'csrf_token=new-csrf; Path=/',
          ],
        })
      }
      if (call.url.endsWith('/api/v1/auth/logout')) {
        return jsonResponse(200)
      }
      if (call.url.endsWith('/api/v1/auth/guest')) {
        expect(headerValue(call, 'cookie') ?? '').not.toContain('access_token')
        expect(headerValue(call, 'cookie') ?? '').not.toContain('refresh_token')
        expect(headerValue(call, 'cookie') ?? '').not.toContain('csrf_token')
        return jsonResponse(200, {
          setCookies: [
            'access_token=guest-access; Path=/; HttpOnly',
            'refresh_token=guest-refresh; Path=/; HttpOnly',
            'csrf_token=guest-csrf; Path=/',
          ],
        })
      }
      if (headerValue(call, 'cookie')?.includes('access_token=guest-access')) {
        return jsonResponse(200, { body: { totalItems: 0 } })
      }
      return jsonResponse(401, { reason: 'AUTH_REQUIRED' })
    })

    const request = makeRequest('/api/v1/cart', {
      headers: {
        cookie: cookieHeader({
          access_token: 'old-access',
          refresh_token: 'old-refresh',
          csrf_token: 'old-csrf',
        }),
      },
    })

    const outcome = await forwardWithRecovery(request, {
      backendOrigin: 'https://api.test',
      fetchImpl: mock.impl,
    })

    expect(outcome.recoveredAsGuest).toBe(true)
    expect(outcome.response.headers.get(SESSION_RECOVERED_HEADER)).toBe('guest')
    expect(outcome.response.headers.getSetCookie().join('|')).toContain('access_token=guest-access')
    expect(headerValue(mock.calls.at(-1)!, 'x-csrf-token')).toBe('guest-csrf')
  })

  it('creates a guest when refresh is rejected', async () => {
    const mock = fetchMock((call) => {
      if (call.url.endsWith('/api/v1/auth/refresh')) {
        return jsonResponse(401, { body: { detail: 'Session is revoked or expired' } })
      }
      if (call.url.endsWith('/api/v1/auth/logout')) {
        return jsonResponse(200)
      }
      if (call.url.endsWith('/api/v1/auth/guest')) {
        return jsonResponse(200, {
          setCookies: [
            'access_token=guest-access; Path=/; HttpOnly',
            'refresh_token=guest-refresh; Path=/; HttpOnly',
            'csrf_token=guest-csrf; Path=/',
          ],
        })
      }
      if (headerValue(call, 'cookie')?.includes('access_token=guest-access')) {
        return jsonResponse(200, { body: { totalItems: 0 } })
      }
      return jsonResponse(401, { reason: 'AUTH_REQUIRED' })
    })

    const request = makeRequest('/api/v1/cart', {
      headers: {
        cookie: cookieHeader({
          access_token: 'old-access',
          refresh_token: 'old-refresh',
          csrf_token: 'old-csrf',
        }),
      },
    })

    const outcome = await forwardWithRecovery(request, {
      backendOrigin: 'https://api.test',
      fetchImpl: mock.impl,
    })

    expect(outcome.recoveredAsGuest).toBe(true)
    expect(mock.calls.some((call) => call.url.endsWith('/api/v1/auth/logout'))).toBe(true)
    expect(outcome.response.status).toBe(200)
  })

  it('does not create a guest when refresh has a network failure', async () => {
    const mock = fetchMock((call) => {
      if (call.url.endsWith('/api/v1/auth/refresh')) throw new Error('network down')
      return jsonResponse(401, { reason: 'AUTH_REQUIRED' })
    })

    const request = makeRequest('/api/v1/cart', {
      headers: {
        cookie: cookieHeader({
          access_token: 'old-access',
          refresh_token: 'old-refresh',
          csrf_token: 'old-csrf',
        }),
      },
    })

    const outcome = await forwardWithRecovery(request, {
      backendOrigin: 'https://api.test',
      fetchImpl: mock.impl,
    })

    expect(outcome.recoveredAsGuest).toBe(false)
    expect(outcome.response.status).toBe(401)
    expect(mock.calls).toHaveLength(2)
    expect(mock.calls.some((call) => call.url.endsWith('/api/v1/auth/guest'))).toBe(false)
  })

  it('does not create a guest when refresh returns 5xx', async () => {
    const mock = fetchMock((call) => {
      if (call.url.endsWith('/api/v1/auth/refresh')) return jsonResponse(503)
      return jsonResponse(401, { reason: 'AUTH_REQUIRED' })
    })

    const request = makeRequest('/api/v1/cart', {
      headers: {
        cookie: cookieHeader({
          access_token: 'old-access',
          refresh_token: 'old-refresh',
          csrf_token: 'old-csrf',
        }),
      },
    })

    const outcome = await forwardWithRecovery(request, {
      backendOrigin: 'https://api.test',
      fetchImpl: mock.impl,
    })

    expect(outcome.recoveredAsGuest).toBe(false)
    expect(outcome.response.status).toBe(401)
    expect(mock.calls.some((call) => call.url.endsWith('/api/v1/auth/guest'))).toBe(false)
  })

  it('passes REGISTERED_REQUIRED straight through', async () => {
    const mock = fetchMock(() => jsonResponse(401, { reason: 'REGISTERED_REQUIRED' }))
    const request = makeRequest('/api/v1/checkout', { method: 'POST', body: '{}' })

    const outcome = await forwardWithRecovery(request, {
      backendOrigin: 'https://api.test',
      fetchImpl: mock.impl,
    })

    expect(mock.calls).toHaveLength(1)
    expect(outcome.recoveredAsGuest).toBe(false)
    expect(outcome.response.status).toBe(401)
  })

  it('retries a mutation with its body and rotated CSRF token', async () => {
    const mock = fetchMock((call) => {
      if (call.url.endsWith('/api/v1/auth/refresh')) {
        return jsonResponse(200, {
          setCookies: [
            'access_token=new-access; Path=/; HttpOnly',
            'csrf_token=new-csrf; Path=/',
          ],
        })
      }
      if (headerValue(call, 'cookie')?.includes('access_token=new-access')) {
        return jsonResponse(200, { body: { totalItems: 1 } })
      }
      return jsonResponse(401, { reason: 'AUTH_REQUIRED' })
    })

    const request = makeRequest('/api/v1/cart/items', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: cookieHeader({
          access_token: 'old-access',
          refresh_token: 'old-refresh',
          csrf_token: 'old-csrf',
        }),
      },
      body: JSON.stringify({ productId: 'p1', colorName: 'Bone', size: 'M', quantity: 1 }),
    })

    await forwardWithRecovery(request, {
      backendOrigin: 'https://api.test',
      fetchImpl: mock.impl,
    })

    const retry = mock.calls.at(-1)!
    expect(retry.init.method).toBe('POST')
    expect(headerValue(retry, 'x-csrf-token')).toBe('new-csrf')
    expect(new TextDecoder().decode(retry.init.body as ArrayBuffer)).toContain('"productId":"p1"')
  })
})
