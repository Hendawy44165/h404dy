import { apiRequest } from './api'
import type { DeliveryDetails, Order, PaymentMethod } from '@/types/order'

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

export function getOrder(orderId: string) {
  return apiRequest<Order>(`/api/v1/orders/${encodeURIComponent(orderId)}`)
}

export function getOrders() {
  return apiRequest<Order[]>('/api/v1/orders')
}
