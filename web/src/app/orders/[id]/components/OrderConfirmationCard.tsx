/**
 * Order confirmation card.
 * Presents the success state, order number, payment method, total, and navigation
 * links back to shopping or the order history.
 */
import Link from 'next/link'
import { CheckCircle2 } from 'lucide-react'
import type { Order } from '@/types/order'

/**
 * Renders the order confirmation summary card.
 * @param order - The placed order whose id, total, and payment details are shown.
 * @returns The confirmation page UI.
 */
export default function OrderConfirmationCard({ order }: { order: Order }) {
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
