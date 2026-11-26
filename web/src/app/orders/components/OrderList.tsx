import Link from 'next/link'
import type { Order } from '@/types/order'

export default function OrderList({ orders }: { orders: Order[] }) {
  return (
    <div className="order-list">
      {orders.map((order) => (
        <Link className="order-row" href={`/orders/${encodeURIComponent(order.id)}`} key={order.id}>
          <span><small>رقم الطلب</small><strong dir="ltr">{order.id}</strong></span>
          <span><small>الحالة</small><strong>مؤكد</strong></span>
          <span><small>الإجمالي</small><strong>{order.total.toLocaleString('ar-EG')} ج.م</strong></span>
        </Link>
      ))}
    </div>
  )
}
