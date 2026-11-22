'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, CreditCard, Truck } from 'lucide-react'
import { placeOrder } from '@/services/orders'
import { useAppDispatch, useAppSelector } from '@/lib/hooks'
import { cartLoaded } from '@/lib/features/cartSlice'
import type { DeliveryDetails, PaymentMethod } from '@/types/order'

const governorates = ['القاهرة', 'الجيزة', 'الإسكندرية', 'الدقهلية', 'الشرقية', 'القليوبية', 'البحر الأحمر', 'أسوان']

export default function CheckoutView() {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const { cart, status } = useAppSelector((state) => state.cart)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [delivery, setDelivery] = useState<DeliveryDetails>({
    fullName: '',
    phone: '',
    governorate: '',
    address: '',
    notes: '',
  })

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!cart?.items.length) return
    setSubmitting(true)
    setError('')
    try {
      const order = await placeOrder({ delivery, paymentMethod })
      dispatch(cartLoaded({ items: [], totalItems: 0, subtotal: 0 }))
      sessionStorage.setItem(`h4-order-${order.id}`, JSON.stringify(order))
      router.push(`/orders/${encodeURIComponent(order.id)}`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'تعذر إتمام الطلب. حاول مرة أخرى.')
    } finally {
      setSubmitting(false)
    }
  }

  if (status === 'loading' || status === 'idle') {
    return <main className="page-shell state-message" role="status">جارٍ تحميل الحقيبة…</main>
  }
  if (!cart?.items.length) {
    return (
      <main className="page-shell checkout-empty">
        <p>أكمل اختيارك أولاً، ثم عد لإتمام الطلب.</p>
        <Link className="button-link" href="/products">تصفح المنتجات</Link>
      </main>
    )
  }

  return (
    <main className="page-shell checkout-page">
      <div className="section-heading">
        <div><p className="eyebrow">إتمام الطلب</p><h1>بيانات التوصيل والدفع</h1></div>
        <span>خطوة آمنة ومبسطة</span>
      </div>
      <form className="checkout-layout" onSubmit={submit}>
        <div className="checkout-form">
          <section>
            <h2>بيانات التواصل والتوصيل</h2>
            <div className="checkout-fields">
              <label>
                <span>الاسم بالكامل</span>
                <input required minLength={2} value={delivery.fullName} onChange={(event) => setDelivery({ ...delivery, fullName: event.target.value })} autoComplete="name" />
              </label>
              <label>
                <span>رقم الهاتف</span>
                <input required minLength={7} inputMode="tel" value={delivery.phone} onChange={(event) => setDelivery({ ...delivery, phone: event.target.value })} autoComplete="tel" />
              </label>
              <label>
                <span>المحافظة</span>
                <select required value={delivery.governorate} onChange={(event) => setDelivery({ ...delivery, governorate: event.target.value })}>
                  <option value="">اختر المحافظة</option>
                  {governorates.map((governorate) => <option key={governorate} value={governorate}>{governorate}</option>)}
                </select>
              </label>
              <label className="full-field">
                <span>عنوان التوصيل</span>
                <textarea required minLength={5} rows={3} value={delivery.address} onChange={(event) => setDelivery({ ...delivery, address: event.target.value })} autoComplete="street-address" />
              </label>
              <label className="full-field">
                <span>ملاحظات (اختياري)</span>
                <textarea rows={2} value={delivery.notes} onChange={(event) => setDelivery({ ...delivery, notes: event.target.value })} />
              </label>
            </div>
          </section>
          <section>
            <h2>طريقة الدفع</h2>
            <div className="payment-options">
              <label className={paymentMethod === 'cod' ? 'payment-option selected' : 'payment-option'}>
                <input type="radio" name="payment" value="cod" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')} />
                <Truck size={20} />
                <span><strong>الدفع عند الاستلام</strong><small>ادفع نقداً عند وصول الطلب</small></span>
              </label>
              <label className={paymentMethod === 'paymob' ? 'payment-option selected' : 'payment-option'}>
                <input type="radio" name="payment" value="paymob" checked={paymentMethod === 'paymob'} onChange={() => setPaymentMethod('paymob')} />
                <CreditCard size={20} />
                <span><strong>الدفع الإلكتروني</strong><small>تجربة دفع Paymob تجريبية</small></span>
              </label>
            </div>
          </section>
        </div>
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
      </form>
    </main>
  )
}
