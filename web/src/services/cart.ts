import { ApiError, apiRequest } from './api'
import { ensureGuestSession } from './auth'
import type { Cart } from '@/types/cart'

async function withGuestSession<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await ensureGuestSession()
      return operation()
    }
    throw error
  }
}

export function getCart() {
  return withGuestSession(() => apiRequest<Cart>('/api/v1/cart'))
}

export function addCartItem(input: {
  productId: string
  colorName: string
  size: string
  quantity: number
}) {
  return withGuestSession(() =>
    apiRequest<Cart>('/api/v1/cart/items', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  )
}

export function setCartItemQuantity(itemKey: string, quantity: number) {
  return withGuestSession(() =>
    apiRequest<Cart>(`/api/v1/cart/items/${encodeURIComponent(itemKey)}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity }),
    }),
  )
}

export function removeCartItem(itemKey: string) {
  return withGuestSession(() =>
    apiRequest<Cart>(`/api/v1/cart/items/${encodeURIComponent(itemKey)}`, {
      method: 'DELETE',
    }),
  )
}
