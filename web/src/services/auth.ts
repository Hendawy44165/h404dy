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

function toNumber(value: number | string | null | undefined): number {
  if (typeof value === 'number') return value
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function normalizeUser(user: AuthUser): AuthUser {
  return {
    ...user,
    fullName: user.fullName ?? null,
    email: user.email ?? null,
    phone: user.phone ?? null,
    createdAt: user.createdAt ?? null,
  }
}

function normalizeCartItem(item: AuthCartSummaryItem): AuthCartSummaryItem {
  return { ...item, price: toNumber(item.price) }
}

function normalizeCart(cart: AuthCartSummary | null): AuthCartSummary | null {
  if (!cart) return null
  return { ...cart, items: cart.items.map(normalizeCartItem) }
}

function normalizeOrderItem(item: AuthProfileOrderItem): AuthProfileOrderItem {
  return {
    ...item,
    unitPrice: toNumber(item.unitPrice),
    subtotal: toNumber(item.subtotal),
  }
}

function normalizeOrder(order: AuthProfileOrder): AuthProfileOrder {
  return {
    ...order,
    totalAmount: toNumber(order.totalAmount),
    items: order.items.map(normalizeOrderItem),
  }
}

function normalizeAuthResponse(response: AuthResponse): AuthResponse {
  return { ...response, user: normalizeUser(response.user), cart: normalizeCart(response.cart) }
}

function normalizeProfile(response: UserProfileResponse): UserProfileResponse {
  return {
    user: normalizeUser(response.user),
    cart: normalizeCart(response.cart),
    orders: response.orders.map(normalizeOrder),
  }
}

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

async function ensureCsrf(): Promise<void> {
  if (!readCookie('csrf_token')) {
    await ensureGuestSession()
  }
}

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

export async function getMe(): Promise<UserProfileResponse> {
  return normalizeProfile(await apiRequest<UserProfileResponse>('/api/v1/auth/me'))
}

export async function login(input: LoginInput): Promise<AuthResponse> {
  await ensureCsrf()
  const response = await apiRequest<AuthResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return normalizeAuthResponse(response)
}

export async function register(input: RegisterInput): Promise<AuthResponse> {
  await ensureCsrf()
  const response = await apiRequest<AuthResponse>('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return normalizeAuthResponse(response)
}

export async function logout(): Promise<void> {
  await ensureCsrf()
  await apiRequest<{ message: string }>('/api/v1/auth/logout', { method: 'POST' })
}

export interface GuestReset {
  user: AuthUser
  cart: AuthCartSummary | null
}

export async function resetToGuestSession(): Promise<GuestReset> {
  const guest = await ensureGuestSession()
  return { user: guest.user, cart: guest.cart }
}
