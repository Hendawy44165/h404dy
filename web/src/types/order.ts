/**
 * order.ts (types)
 *
 * Order and checkout type definitions: payment methods, delivery details and
 * the confirmed order shape returned by the orders API.
 */

import type { CartItem } from './cart'

/**
 * Supported payment methods (cash on delivery only).
 */
export type PaymentMethod = 'cod'

/**
 * Customer delivery information captured at checkout.
 */
export interface DeliveryDetails {
  fullName: string
  phone: string
  governorate: string
  address: string
  notes: string
}

/**
 * A confirmed order with its line items and monetary totals.
 */
export interface Order {
  id: string
  status: 'confirmed'
  paymentMethod: PaymentMethod
  paymentStatus: 'cod'
  delivery: DeliveryDetails
  items: CartItem[]
  subtotal: number
  shipping: number
  total: number
}
