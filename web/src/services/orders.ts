/**
 * orders.ts
 *
 * Checkout and order-history service. Wraps `/api/v1/checkout` and
 * `/api/v1/orders` endpoints, forwarding the idempotency key required to make
 * checkout retries safe.
 */

import { apiRequest } from './api'
import type { DeliveryDetails, Order, PaymentMethod } from '@/types/order'

/**
 * Places an order for the current cart.
 *
 * @param input - Delivery details and selected payment method.
 * @param idempotencyKey - Client-generated key ensuring retries return the
 * same order instead of creating duplicates.
 * @returns A promise resolving to the confirmed order.
 * @throws {ApiError} When checkout fails.
 */
export function placeOrder(input: {
  delivery: DeliveryDetails
  paymentMethod: PaymentMethod
}, idempotencyKey: string) {
  return apiRequest<Order>('/api/v1/checkout', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify(input),
  })
}

/**
 * Fetches a single order by id.
 *
 * @param orderId - Order identifier.
 * @returns A promise resolving to the order.
 */
export function getOrder(orderId: string) {
  return apiRequest<Order>(`/api/v1/orders/${encodeURIComponent(orderId)}`)
}

/**
 * Fetches all orders visible to the current session.
 *
 * @returns A promise resolving to an array of orders.
 */
export function getOrders() {
  return apiRequest<Order[]>('/api/v1/orders')
}
