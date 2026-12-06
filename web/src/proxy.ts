/**
 * proxy.ts
 *
 * Next.js Proxy (the Next 16 replacement for Middleware).
 *
 * Protected API requests are forwarded to FastAPI so the proxy can inspect the
 * real response and recover an expired/invalid session before the frontend
 * sees it. Public catalog and auth-mutation requests continue to the existing
 * `/api` rewrite untouched.
 */

import { NextResponse, type NextRequest } from 'next/server'
import { forwardWithRecovery, isProtectedApiPath } from '@/lib/sessionProxy'

/**
 * Forward API requests, recovering protected sessions when needed.
 *
 * @param request - The incoming Next.js request.
 * @returns The backend response, or a pass-through for public/auth routes.
 */
export async function proxy(request: NextRequest): Promise<Response> {
  if (!isProtectedApiPath(request.nextUrl.pathname)) {
    return NextResponse.next()
  }

  const { response } = await forwardWithRecovery(request)
  return response
}

export const config = {
  matcher: ['/api/v1/:path*'],
}
