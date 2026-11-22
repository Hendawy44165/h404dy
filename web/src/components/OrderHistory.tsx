'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { Order } from '@/types/order'

export default function OrderHistory() {
  const [orders, setOrders] = useState<Order[]>([])

  useEffect(() => {
    const saved: Order[] = []
    for (let index = 0; index < sessionStorage.length; index += 1) {
      const key = sessionStorage.key(index)
      if (!key?.startsWith('h4-order-')) continue
      try {
        saved.push(JSON.parse(sessionStorage.getItem(key) ?? 'null') as Order)
      } catch {
        // Ignore malformed demo session entries.
      }
    }
    setOrders(saved.filter(Boolean))
  }, [])

  return (
    <main className="page-shell order-history">
      <div className="section-heading">
        <div><p className="eyebrow">حسابك التجريبي</p><h1>طلباتي</h1></div>
      </div>
      {orders.length === 0 ? (
        <div className="empty-cart"><p>لا توجد طلبات محفوظة في هذا الجهاز.</p><Link className="button-link" href="/products">ابدأ التسوق</Link></div>
      ) : (
        <div className="order-list">
          {orders.map((order) => (
            <Link className="order-row" href={`/orders/${encodeURIComponent(order.id)}`} key={order.id}>
              <span><small>رقم الطلب</small><strong dir="ltr">{order.id}</strong></span>
              <span><small>الحالة</small><strong>{order.status === 'confirmed' ? 'مؤكد' : 'بانتظار الدفع'}</strong></span>
              <span><small>الإجمالي</small><strong>{order.total.toLocaleString('ar-EG')} ج.م</strong></span>
            </Link>
          ))}
        </div>
      )}
    </main>
  )
}
