'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check } from 'lucide-react'
import { placeOrder } from '@/services/orders'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { cartLoaded } from '@/store/features/cartSlice'
import type { DeliveryDetails } from '@/types/order'
import DeliverySection from './components/DeliverySection'
import PaymentSection from './components/PaymentSection'
import CheckoutSummary from './components/CheckoutSummary'

export default function CheckoutPage() {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const { cart, status } = useAppSelector((state) => state.cart)
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null)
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
    const requestKey = idempotencyKey ?? crypto.randomUUID()
    setIdempotencyKey(requestKey)
    try {
      const order = await placeOrder({ delivery, paymentMethod: 'cod' }, requestKey)
      dispatch(cartLoaded({ items: [], totalItems: 0, subtotal: 0 }))
      setIdempotencyKey(null)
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
          <DeliverySection delivery={delivery} onChange={(changes) => setDelivery({ ...delivery, ...changes })} />
          <PaymentSection />
        </div>
        <CheckoutSummary cart={cart} error={error} submitting={submitting} />
      </form>
    </main>
  )
}
