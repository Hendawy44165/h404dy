import { apiRequest } from './api'
import type { Cart } from '@/types/cart'

export function getCart() {
  return apiRequest<Cart>('/api/v1/cart')
}

export function addCartItem(input: {
  productId: string
  colorName: string
  size: string
  quantity: number
}) {
  return apiRequest<Cart>('/api/v1/cart/items', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function setCartItemQuantity(itemKey: string, quantity: number) {
  return apiRequest<Cart>(`/api/v1/cart/items/${encodeURIComponent(itemKey)}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  })
}

export function removeCartItem(itemKey: string) {
  return apiRequest<Cart>(`/api/v1/cart/items/${encodeURIComponent(itemKey)}`, {
    method: 'DELETE',
  })
}
