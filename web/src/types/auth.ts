export interface AuthUser {
  id: number
  accountType: 'guest' | 'registered' | string
  role: string
  email: string | null
  fullName: string | null
  phone: string | null
  createdAt: string | null
}

export interface AuthCartSummaryItem {
  variantId: number
  productName: string
  size: string
  colorName: string
  quantity: number
  price: number
}

export interface AuthCartSummary {
  id: number
  userId: number
  totalItems: number
  items: AuthCartSummaryItem[]
}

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

export interface AuthResponse {
  user: AuthUser
  cart: AuthCartSummary | null
  message: string
}

export interface UserProfileResponse {
  user: AuthUser
  cart: AuthCartSummary | null
  orders: AuthProfileOrder[]
}

export interface LoginInput {
  email: string
  password: string
}

export interface RegisterInput {
  email: string
  password: string
  fullName: string
  phone?: string
}
