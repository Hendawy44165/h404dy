import { Truck } from 'lucide-react'

export default function PaymentSection() {
  return (
    <section>
      <h2>طريقة الدفع</h2>
      <div className="payment-options">
        <label className="payment-option selected">
          <input type="radio" name="payment" value="cod" checked readOnly />
          <Truck size={20} />
          <span><strong>الدفع عند الاستلام</strong><small>ادفع نقداً عند وصول الطلب</small></span>
        </label>
      </div>
    </section>
  )
}
