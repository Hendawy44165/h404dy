import Link from 'next/link'
import type { Cart } from '@/types/cart'

export default function CartSummary({ cart }: { cart: Cart }) {
  return (
    <aside className="cart-summary">
      <h2>ملخص الطلب</h2>
      <div><span>المجموع الفرعي</span><strong>{cart.subtotal.toLocaleString('ar-EG')} ج.م</strong></div>
      <p>يتم التحقق من السعر والمخزون عند تأكيد الطلب.</p>
      <Link className="checkout-button" href="/checkout">إتمام الطلب</Link>
      <Link href="/">متابعة التسوق</Link>
    </aside>
  )
}
