/**
 * cart.ts
 *
 * Cart domain service. Wraps the `/api/v1/cart` endpoints for reading and
 * mutating the server-side cart. Automatically bootstraps a guest session and
 * retries once when a request is rejected with 401.
 */

import { ApiError, apiRequest } from './api'
import { ensureGuestSession } from './auth'
import type { Cart } from '@/types/cart'

/**
 * Runs a cart operation, retrying once after ensuring a guest session on 401.
 *
 * @typeParam T - Operation result type.
 * @param operation - The cart request to execute.
 * @returns The operation result.
 * @throws {ApiError} For non-401 failures or a failed retry.
 */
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

/**
 * Fetches the current cart.
 *
 * @returns A promise resolving to the server cart.
 */
export function getCart() {
  return withGuestSession(() => apiRequest<Cart>('/api/v1/cart'))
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
  return withGuestSession(() =>
    apiRequest<Cart>('/api/v1/cart/items', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  )
}

/**
 * Sets the quantity of an existing cart line.
 *
 * @param itemKey - Stable cart line key.
 * @param quantity - Desired quantity.
 * @returns A promise resolving to the updated cart.
 */
export function setCartItemQuantity(itemKey: string, quantity: number) {
  return withGuestSession(() =>
    apiRequest<Cart>(`/api/v1/cart/items/${encodeURIComponent(itemKey)}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity }),
    }),
  )
}

/**
 * Removes a line from the cart.
 *
 * @param itemKey - Stable cart line key.
 * @returns A promise resolving to the updated cart.
 */
export function removeCartItem(itemKey: string) {
  return withGuestSession(() =>
    apiRequest<Cart>(`/api/v1/cart/items/${encodeURIComponent(itemKey)}`, {
      method: 'DELETE',
    }),
  )
}
