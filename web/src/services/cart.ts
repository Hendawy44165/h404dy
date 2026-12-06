/**
 * cart.ts
 *
 * Cart domain service. Wraps the `/api/v1/cart` endpoints for reading and
 * mutating the server-side cart. Session refresh and guest fallback are handled
 * by `proxy.ts`, so these calls go straight through the shared fetch layer.
 */

import { apiRequest } from './api'
import type { Cart } from '@/types/cart'

/**
 * Fetches the current cart.
 *
 * @returns A promise resolving to the server cart.
 */
export function getCart() {
  return apiRequest<Cart>('/api/v1/cart')
}

/**
 * Adds a product variant to the cart.
 *
 * @param input - Product id, color name, size and quantity to add.
 * @returns A promise resolving to the updated cart.
 */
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

/**
 * Sets the quantity of an existing cart line.
 *
 * @param itemKey - Stable cart line key.
 * @param quantity - Desired quantity.
 * @returns A promise resolving to the updated cart.
 */
export function setCartItemQuantity(itemKey: string, quantity: number) {
  return apiRequest<Cart>(`/api/v1/cart/items/${encodeURIComponent(itemKey)}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  })
}

/**
 * Removes a line from the cart.
 *
 * @param itemKey - Stable cart line key.
 * @returns A promise resolving to the updated cart.
 */
export function removeCartItem(itemKey: string) {
  return apiRequest<Cart>(`/api/v1/cart/items/${encodeURIComponent(itemKey)}`, {
    method: 'DELETE',
  })
}
