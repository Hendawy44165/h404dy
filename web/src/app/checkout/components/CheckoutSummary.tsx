import { Check } from 'lucide-react'
import type { Cart } from '@/types/cart'

interface CheckoutSummaryProps {
  cart: Cart
  error: string
  submitting: boolean
}

export default function CheckoutSummary({ cart, error, submitting }: CheckoutSummaryProps) {
  return (
    <aside className="checkout-summary">
      <h2>ملخص الطلب</h2>
      {cart.items.map((item) => (
        <div className="checkout-line" key={item.itemKey}>
          <span>{item.product.nameAr}<small>{item.selectedColor.nameAr} · {item.selectedSize} × {item.quantity}</small></span>
          <strong>{item.lineTotal.toLocaleString('ar-EG')} ج.م</strong>
        </div>
      ))}
      <div className="checkout-total"><span>الإجمالي</span><strong>{cart.subtotal.toLocaleString('ar-EG')} ج.م</strong></div>
      {error && <p className="inline-error" role="alert">{error}</p>}
      <button className="button-link checkout-submit" type="submit" disabled={submitting}>
        {submitting ? 'جارٍ تأكيد الطلب…' : <><Check size={16} /> تأكيد الطلب</>}
      </button>
    </aside>
  )
}
