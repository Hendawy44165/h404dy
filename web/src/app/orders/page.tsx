'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getOrders } from '@/services/orders'
import type { Order } from '@/types/order'
import OrderList from './components/OrderList'

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getOrders()
      .then((result) => {
        if (active) setOrders(result)
      })
      .catch((reason) => {
        if (active) setError(reason instanceof Error ? reason.message : 'تعذر تحميل الطلبات')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <main className="page-shell order-history">
      <div className="section-heading">
        <div><p className="eyebrow">حسابك التجريبي</p><h1>طلباتي</h1></div>
      </div>
      {loading ? (
        <div className="state-message" role="status">جارٍ تحميل الطلبات…</div>
      ) : error ? (
        <div className="state-message error-message" role="alert">{error}</div>
      ) : orders.length === 0 ? (
        <div className="empty-cart"><p>لا توجد طلبات لهذا الحساب بعد.</p><Link className="button-link" href="/products">ابدأ التسوق</Link></div>
      ) : (
        <OrderList orders={orders} />
      )}
    </main>
  )
}
