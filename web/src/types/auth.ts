/**
 * auth.ts (types)
 *
 * Type definitions for authentication, profile, cart summaries and orders as
 * returned by the auth API. Shared by the auth service and profile screens.
 */

/**
 * Authenticated or guest user identity.
 */
export interface AuthUser {
  id: number
  accountType: 'guest' | 'registered' | string
  role: string
  email: string | null
  fullName: string | null
  phone: string | null
  createdAt: string | null
}

/**
 * A single cart line inside an auth/profile response.
 */
export interface AuthCartSummaryItem {
  variantId: number
  productName: string
  size: string
  colorName: string
  quantity: number
  price: number
}

/**
 * Compact cart representation embedded in auth/profile responses.
 */
export interface AuthCartSummary {
  id: number
  userId: number
  totalItems: number
  items: AuthCartSummaryItem[]
}

/**
 * A line item of a historical profile order.
 */
export interface AuthProfileOrderItem {
  variantId: number
  productName: string
  sku: string
  size: string
  colorName: string
  quantity: number
  unitPrice: number
  subtotal: number
}

/**
 * A historical order shown on the profile page.
 */
export interface AuthProfileOrder {
  id: number
  orderNumber: string
  status: string
  paymentMethod: string
  totalAmount: number
  customerName: string
  customerPhone: string
  shippingAddress: string
  shippingCity: string
  createdAt: string
  items: AuthProfileOrderItem[]
}

/**
 * Response returned by login, register and guest-session endpoints.
 */
export interface AuthResponse {
  user: AuthUser
  cart: AuthCartSummary | null
  message: string
}

/**
 * Response returned by the `/auth/me` profile endpoint.
 */
export interface UserProfileResponse {
  user: AuthUser
  cart: AuthCartSummary | null
  orders: AuthProfileOrder[]
}

/**
 * Credentials submitted when signing in.
 */
export interface LoginInput {
  email: string
  password: string
}

/**
 * Fields submitted when creating an account.
 */
export interface RegisterInput {
  email: string
  password: string
  fullName: string
  phone?: string
}
