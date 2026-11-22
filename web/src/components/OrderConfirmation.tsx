'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, Clock3 } from 'lucide-react'
import { getOrder } from '@/services/orders'
import type { Order } from '@/types/order'

export default function OrderConfirmation({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const saved = sessionStorage.getItem(`h4-order-${orderId}`)
    if (saved) {
      try {
        setOrder(JSON.parse(saved) as Order)
        return
      } catch {
        sessionStorage.removeItem(`h4-order-${orderId}`)
      }
    }
    getOrder(orderId).then(setOrder).catch((reason) => setError(reason instanceof Error ? reason.message : 'تعذر تحميل تفاصيل الطلب'))
  }, [orderId])

  if (!order && !error) return <main className="page-shell state-message" role="status">جارٍ تحميل تأكيد الطلب…</main>
  if (error) return <main className="page-shell state-message error-message" role="alert"><p>{error}</p><Link className="text-link" href="/orders">عرض الطلبات</Link></main>
  if (!order) return null

  const confirmed = order.status === 'confirmed'
  return (
    <main className="page-shell confirmation-page">
      <div className="confirmation-card">
        {confirmed ? <CheckCircle2 size={44} /> : <Clock3 size={44} />}
        <p className="eyebrow">{confirmed ? 'تم تأكيد الطلب' : 'بانتظار تأكيد الدفع'}</p>
        <h1>{confirmed ? 'شكراً لك، وصلنا طلبك' : 'تم استلام طلبك'}</h1>
        <p>رقم الطلب <strong dir="ltr">{order.id}</strong></p>
        <div className="confirmation-status">
          <span>طريقة الدفع</span>
          <strong>{order.paymentMethod === 'cod' ? 'الدفع عند الاستلام' : 'Paymob — تجريبي'}</strong>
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
