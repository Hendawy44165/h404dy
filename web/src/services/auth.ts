/**
 * auth.ts
 *
 * Authentication and profile domain service. Wraps the `/api/v1/auth/*`
 * endpoints, normalizes nullable/numeric fields from the backend, and maps API
 * errors to Arabic user-facing messages. Also manages guest sessions and CSRF
 * bootstrapping used by other services.
 */

import { ApiError, apiRequest, readCookie } from './api'
import type {
  AuthCartSummary,
  AuthCartSummaryItem,
  AuthProfileOrder,
  AuthProfileOrderItem,
  AuthResponse,
  AuthUser,
  LoginInput,
  RegisterInput,
  UserProfileResponse,
} from '@/types/auth'

/**
 * Coerces a possibly-string or nullable numeric value into a finite number.
 *
 * @param value - Number, numeric string, null or undefined.
 * @returns The parsed number, or 0 when not finite.
 */
function toNumber(value: number | string | null | undefined): number {
  if (typeof value === 'number') return value
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

/**
 * Ensures the optional profile fields on a user are explicit nulls.
 *
 * @param user - Raw user from the API.
 * @returns A user object with normalized optional fields.
 */
function normalizeUser(user: AuthUser): AuthUser {
  return {
    ...user,
    fullName: user.fullName ?? null,
    email: user.email ?? null,
    phone: user.phone ?? null,
    createdAt: user.createdAt ?? null,
  }
}

/**
 * Normalizes a cart summary item's price to a number.
 *
 * @param item - Raw cart item from the API.
 * @returns The item with a numeric price.
 */
function normalizeCartItem(item: AuthCartSummaryItem): AuthCartSummaryItem {
  return { ...item, price: toNumber(item.price) }
}

/**
 * Normalizes a nullable cart summary and all of its items.
 *
 * @param cart - Raw cart summary or null.
 * @returns The normalized cart, or null when input was null.
 */
function normalizeCart(cart: AuthCartSummary | null): AuthCartSummary | null {
  if (!cart) return null
  return { ...cart, items: cart.items.map(normalizeCartItem) }
}

/**
 * Normalizes monetary fields on a profile order item.
 *
 * @param item - Raw profile order item.
 * @returns The item with numeric unit price and subtotal.
 */
function normalizeOrderItem(item: AuthProfileOrderItem): AuthProfileOrderItem {
  return {
    ...item,
    unitPrice: toNumber(item.unitPrice),
    subtotal: toNumber(item.subtotal),
  }
}

/**
 * Normalizes a profile order total and its line items.
 *
 * @param order - Raw profile order.
 * @returns The order with numeric total and normalized items.
 */
function normalizeOrder(order: AuthProfileOrder): AuthProfileOrder {
  return {
    ...order,
    totalAmount: toNumber(order.totalAmount),
    items: order.items.map(normalizeOrderItem),
  }
}

/**
 * Normalizes an auth response's user and cart.
 *
 * @param response - Raw auth response.
 * @returns The response with normalized nested entities.
 */
function normalizeAuthResponse(response: AuthResponse): AuthResponse {
  return { ...response, user: normalizeUser(response.user), cart: normalizeCart(response.cart) }
}

/**
 * Normalizes a profile response's user, cart and orders.
 *
 * @param response - Raw `/auth/me` response.
 * @returns The response with normalized nested entities.
 */
function normalizeProfile(response: UserProfileResponse): UserProfileResponse {
  return {
    user: normalizeUser(response.user),
    cart: normalizeCart(response.cart),
    orders: response.orders.map(normalizeOrder),
  }
}

/**
 * Converts any error into a user-friendly Arabic auth message.
 *
 * Inspects ApiError text and status (401/409/422) for known cases, otherwise
 * passes through the original message.
 *
 * @param error - Unknown thrown value.
 * @returns An Arabic message suitable for display.
 */
export function toArabicAuthError(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return error instanceof Error ? error.message : 'تعذر إكمال الطلب. حاول مرة أخرى.'
  }
  const message = error.message.toLowerCase()
  if (message.includes('invalid email or password')) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
  }
  if (message.includes('already exists')) {
    return 'هذا البريد الإلكتروني مسجل بالفعل. جرّب تسجيل الدخول.'
  }
  if (message.includes('csrf')) {
    return 'انتهت صلاحية الجلسة. حدّث الصفحة وحاول مرة أخرى.'
  }
  if (error.status === 401) {
    return 'يجب تسجيل الدخول للمتابعة.'
  }
  if (error.status === 409) {
    return 'هذا البريد الإلكتروني مسجل بالفعل.'
  }
  if (error.status === 422) {
    return 'تحقق من البيانات المدخلة وحاول مرة أخرى.'
  }
  return error.message
}

/**
 * Guarantees a CSRF cookie exists before a mutating auth request.
 *
 * Creates a guest session when the `csrf_token` cookie is missing.
 *
 * @returns A promise that resolves once CSRF is available.
 */
async function ensureCsrf(): Promise<void> {
  if (!readCookie('csrf_token')) {
    await ensureGuestSession()
  }
}

/**
 * Starts (or reuses) a guest session.
 *
 * Posts to `/auth/guest`, returning the normalized auth response. If the API
 * reports the caller is already registered (400), falls back to the current
 * profile so existing sessions keep working.
 *
 * @returns The normalized guest/auth response.
 * @throws {ApiError} For non-400 failures.
 */
export async function ensureGuestSession(): Promise<AuthResponse> {
  try {
    const response = await apiRequest<AuthResponse>('/api/v1/auth/guest', { method: 'POST' })
    return normalizeAuthResponse(response)
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) {
      // Already signed in as a registered account.
      const profile = await getMe()
      return { user: profile.user, cart: profile.cart, message: '' }
    }
    throw error
  }
}

/**
 * Fetches the current authenticated (or guest) profile.
 *
 * @returns The normalized profile with user, cart and orders.
 * @throws {ApiError} When the request fails.
 */
export async function getMe(): Promise<UserProfileResponse> {
  return normalizeProfile(await apiRequest<UserProfileResponse>('/api/v1/auth/me'))
}

/**
 * Signs in with email and password.
 *
 * Ensures CSRF first, then posts credentials to `/auth/login`.
 *
 * @param input - Login credentials (email and password).
 * @returns The normalized auth response with user and cart.
 * @throws {ApiError} On invalid credentials or other failures.
 */
export async function login(input: LoginInput): Promise<AuthResponse> {
  await ensureCsrf()
  const response = await apiRequest<AuthResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return normalizeAuthResponse(response)
}

/**
 * Creates a registered account.
 *
 * Ensures CSRF first, then posts registration details to `/auth/register`.
 *
 * @param input - Registration fields (email, password, name, optional phone).
 * @returns The normalized auth response for the new account.
 * @throws {ApiError} When the email exists or validation fails.
 */
export async function register(input: RegisterInput): Promise<AuthResponse> {
  await ensureCsrf()
  const response = await apiRequest<AuthResponse>('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return normalizeAuthResponse(response)
}

/**
 * Ends the current session.
 *
 * Ensures CSRF, then posts to `/auth/logout`.
 *
 * @returns A promise that resolves when logout completes.
 * @throws {ApiError} When logout fails.
 */
export async function logout(): Promise<void> {
  await ensureCsrf()
  await apiRequest<{ message: string }>('/api/v1/auth/logout', { method: 'POST' })
}

/**
 * Minimal shape returned when resetting to a guest identity.
 */
export interface GuestReset {
  user: AuthUser
  cart: AuthCartSummary | null
}

/**
 * Resets the client to a fresh guest session.
 *
 * @returns The guest user and (possibly null) cart summary.
 * @throws {ApiError} When a guest session cannot be established.
 */
export async function resetToGuestSession(): Promise<GuestReset> {
  const guest = await ensureGuestSession()
  return { user: guest.user, cart: guest.cart }
}
