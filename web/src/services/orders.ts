import { apiRequest } from './api'
import type { DeliveryDetails, Order, PaymentMethod } from '@/types/order'

export function placeOrder(input: {
  delivery: DeliveryDetails
  paymentMethod: PaymentMethod
}) {
  return apiRequest<Order>('/api/v1/checkout', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function getOrder(orderId: string) {
  return apiRequest<Order>(`/api/v1/orders/${encodeURIComponent(orderId)}`)
}
