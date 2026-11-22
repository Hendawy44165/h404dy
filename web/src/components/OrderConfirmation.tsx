'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { CheckCircle2 } from 'lucide-react'
import { getOrder } from '@/services/orders'
import type { Order } from '@/types/order'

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

  return (
    <main className="page-shell confirmation-page">
      <div className="confirmation-card">
        <CheckCircle2 size={44} />
        <p className="eyebrow">تم تأكيد الطلب</p>
        <h1>شكراً لك، وصلنا طلبك</h1>
        <p>رقم الطلب <strong dir="ltr">{order.id}</strong></p>
        <div className="confirmation-status">
          <span>طريقة الدفع</span>
          <strong>الدفع عند الاستلام</strong>
        </div>
        <div className="confirmation-status">
          <span>إجمالي الطلب</span>
          <strong>{order.total.toLocaleString('ar-EG')} ج.م</strong>
        </div>
        <div className="confirmation-actions">
          <Link className="button-link" href="/products">متابعة التسوق</Link>
          <Link className="text-link" href="/orders">طلباتي</Link>
        </div>
      </div>
    </main>
  )
}
