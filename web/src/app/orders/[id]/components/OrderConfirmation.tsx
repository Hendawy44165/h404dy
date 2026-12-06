'use client'

/**
 * Client loader for an order confirmation view.
 * Fetches the order by id, distinguishes unauthorized access, and renders loading,
 * auth prompt, error, or the confirmation card.
 */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ApiError } from '@/services/api'
import { getOrder } from '@/services/orders'
import type { Order } from '@/types/order'
import OrderConfirmationCard from './OrderConfirmationCard'

/**
 * Loads an order and renders its confirmation state.
 * @param orderId - Decoded order identifier from the route.
 * @returns The confirmation UI or a status/error/auth prompt.
 */
export default function OrderConfirmation({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState('')
  const [unauthorized, setUnauthorized] = useState(false)

  useEffect(() => {
    let active = true
    getOrder(orderId)
      .then((result) => {
        if (active) setOrder(result)
      })
      .catch((reason: unknown) => {
        if (!active) return
        if (reason instanceof ApiError && reason.status === 401) {
          setUnauthorized(true)
          return
        }
        setError(reason instanceof Error ? reason.message : 'تعذر تحميل تفاصيل الطلب')
      })
    return () => {
      active = false
    }
  }, [orderId])

  if (unauthorized) {
    return (
      <main className="page-shell state-message error-message" role="alert">
        <p>سجّل الدخول لعرض تفاصيل هذا الطلب.</p>
        <Link className="text-link" href={`/auth?next=${encodeURIComponent(`/orders/${orderId}`)}`}>
          تسجيل الدخول
        </Link>
      </main>
    )
  }
  if (!order && !error) return <main className="page-shell state-message" role="status">جارٍ تحميل تأكيد الطلب…</main>
  if (error) return <main className="page-shell state-message error-message" role="alert"><p>{error}</p><Link className="text-link" href="/profile">عرض الطلبات</Link></main>
  if (!order) return null

  return <OrderConfirmationCard order={order} />
}
