/**
 * api.test.ts
 *
 * Verifies the client fetch layer no longer refreshes/retries on its own and
 * that it reports proxy-driven guest recovery through the session event bus.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiRequest } from './api'
import { subscribeToSessionRecovered } from './sessionEvents'

function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  })
}

function clearCookies(): void {
  for (const cookie of document.cookie.split(';')) {
    const name = cookie.split('=')[0]?.trim()
    if (!name) continue
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`
  }
}

describe('apiRequest', () => {
  beforeEach(() => {
    clearCookies()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    clearCookies()
  })

  it('does not retry a 401 on its own', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(401, { detail: 'Authentication required' }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(apiRequest('/api/v1/cart')).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
    } satisfies Partial<ApiError>)

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('attaches the CSRF header for mutating requests', async () => {
    document.cookie = 'csrf_token=csrf-value; path=/'
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { ok: true }))
    vi.stubGlobal('fetch', fetchMock)

    await apiRequest('/api/v1/cart/items', {
      method: 'POST',
      body: JSON.stringify({ quantity: 1 }),
    })

    const init = fetchMock.mock.calls[0][1] as RequestInit
    const headers = new Headers(init.headers)
    expect(headers.get('X-CSRF-Token')).toBe('csrf-value')
    expect(headers.get('Accept')).toBe('application/json')
    expect(headers.get('Content-Type')).toBe('application/json')
  })

  it('emits a session-recovered event when the proxy reports a guest', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(200, { ok: true }, { 'x-h404dy-session-recovered': 'guest' }),
    )
    vi.stubGlobal('fetch', fetchMock)

    let recovered = 0
    const unsubscribe = subscribeToSessionRecovered(() => {
      recovered += 1
    })

    try {
      await apiRequest('/api/v1/cart')
    } finally {
      unsubscribe()
    }

    expect(recovered).toBe(1)
  })

  it('does not emit an event for a normal response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { ok: true }))
    vi.stubGlobal('fetch', fetchMock)

    let recovered = 0
    const unsubscribe = subscribeToSessionRecovered(() => {
      recovered += 1
    })

    try {
      await apiRequest('/api/v1/cart')
    } finally {
      unsubscribe()
    }

    expect(recovered).toBe(0)
  })

  it('maps a backend detail into ApiError', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(409, { detail: 'Stock is insufficient' }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(apiRequest('/api/v1/cart/items')).rejects.toMatchObject({
      name: 'ApiError',
      message: 'Stock is insufficient',
      status: 409,
    })
  })
})
