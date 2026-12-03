export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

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

export async function refreshAuthSession(): Promise<boolean> {
  return refreshSessionOnce()
}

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
