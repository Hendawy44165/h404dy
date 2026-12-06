/**
 * cart.ts (types)
 *
 * Client-side cart type definitions used by the cart service and UI: cart
 * lines, the product snapshot embedded in each line, and totals.
 */

import type { ProductColor } from './catalog'

/**
 * Minimal product snapshot stored on a cart line.
 */
export interface CartProduct {
  id: string
  slug: string
  nameEn: string
  nameAr: string
  image: string
  imageAlt: string
  price: number
}

/**
 * A single cart line: product, chosen variant and computed totals.
 */
export interface CartItem {
  itemKey: string
  product: CartProduct
  selectedColor: ProductColor
  selectedSize: string
  quantity: number
  unitPrice: number
  lineTotal: number
}

/**
 * Full cart payload: lines plus aggregate quantities and subtotal.
 */
export interface Cart {
  items: CartItem[]
  totalItems: number
  subtotal: number
}
