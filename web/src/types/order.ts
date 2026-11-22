import type { CartItem } from './cart'

export type PaymentMethod = 'cod'

export interface DeliveryDetails {
  fullName: string
  phone: string
  governorate: string
  address: string
  notes: string
}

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
