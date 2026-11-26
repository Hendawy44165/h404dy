'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getOrder } from '@/services/orders'
import type { Order } from '@/types/order'
import OrderConfirmationCard from './OrderConfirmationCard'

export default function OrderConfirmation({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getOrder(orderId)
      .then((result) => {
        if (active) setOrder(result)
      })
      .catch((reason) => {
        if (active) setError(reason instanceof Error ? reason.message : 'تعذر تحميل تفاصيل الطلب')
      })
    return () => {
      active = false
    }
  }, [orderId])

  if (!order && !error) return <main className="page-shell state-message" role="status">جارٍ تحميل تأكيد الطلب…</main>
  if (error) return <main className="page-shell state-message error-message" role="alert"><p>{error}</p><Link className="text-link" href="/orders">عرض الطلبات</Link></main>
  if (!order) return null

  return <OrderConfirmationCard order={order} />
}
