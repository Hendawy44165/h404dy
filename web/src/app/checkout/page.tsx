'use client'

/**
 * Checkout page.
 * Guards the route so only registered users with a non-empty cart can check out,
 * collects delivery details, and submits the order with an idempotency key before
 * redirecting to the order confirmation route.
 */
import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { placeOrder } from '@/services/orders'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { cartLoaded } from '@/store/features/cartSlice'
import type { DeliveryDetails } from '@/types/order'
import CheckoutSummary from './components/CheckoutSummary'
import CheckoutTrustBanner from './components/CheckoutTrustBanner'
import DeliverySection, { type CheckoutFormState } from './components/DeliverySection'
import PaymentSection from './components/PaymentSection'

/** Blank checkout form values used to initialize the delivery form state. */
const initialForm: CheckoutFormState = {
  fullName: '',
  phone: '',
  governorate: '',
  area: '',
  street: '',
  apartment: '',
  landmark: '',
  notes: '',
}

/**
 * Converts the checkout form state into the API delivery payload.
 * Joins address parts and normalizes the phone number into E.164 (+20) format.
 * @param form - The current checkout form values.
 * @returns Delivery details shaped for the order service.
 */
function toDeliveryDetails(form: CheckoutFormState): DeliveryDetails {
  const address = [form.area, form.street, form.apartment, form.landmark]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' - ')
  const phoneDigits = form.phone.replace(/\D/g, '').replace(/^0+/, '')

  return {
    fullName: form.fullName.trim(),
    phone: `+20${phoneDigits}`,
    governorate: form.governorate,
    address,
    notes: form.notes.trim(),
  }
}

/**
 * Renders the checkout page and order-placement form.
 * @returns The checkout UI, or an auth/cart state message when prerequisites are missing.
 */
export default function CheckoutPage() {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const auth = useAppSelector((state) => state.auth)
  const { cart, status, error: cartError } = useAppSelector((state) => state.cart)
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState<CheckoutFormState>(initialForm)

  useEffect(() => {
    if (auth.status === 'failed') {
      router.replace('/auth?next=/checkout')
    } else if (
      auth.status === 'ready' &&
      (!auth.user || auth.user.accountType !== 'registered')
    ) {
      router.replace('/auth?next=/checkout')
    }
  }, [auth.status, auth.user, router])

  /**
   * Submits the order with cash-on-delivery payment and a stable idempotency key.
   * Clears the cart and navigates to the confirmation page on success.
   * @param event - The form submit event, prevented from causing a page reload.
   * @returns A promise that resolves when submission settles.
   */
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!cart?.items.length) return
    setSubmitting(true)
    setError('')
    const requestKey = idempotencyKey ?? crypto.randomUUID()
    setIdempotencyKey(requestKey)
    try {
      const order = await placeOrder({ delivery: toDeliveryDetails(form), paymentMethod: 'cod' }, requestKey)
      dispatch(cartLoaded({ items: [], totalItems: 0, subtotal: 0 }))
      setIdempotencyKey(null)
      router.push(`/orders/${encodeURIComponent(order.id)}`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'تعذر إتمام الطلب. حاول مرة أخرى.')
    } finally {
      setSubmitting(false)
    }
  }

  if (auth.status === 'idle' || auth.status === 'loading') {
    return (
      <main className="checkout-page">
        <div className="checkout-container">
          <div className="checkout-state-card" role="status">جارٍ التحقق من حسابك…</div>
        </div>
      </main>
    )
  }
  if (auth.status !== 'ready' || !auth.user || auth.user.accountType !== 'registered') {
    return (
      <main className="checkout-page">
        <div className="checkout-container">
          <div className="checkout-state-card" role="status">
            جارٍ تحويلك إلى تسجيل الدخول لإتمام الطلب…
          </div>
        </div>
      </main>
    )
  }
  if (status === 'loading' || status === 'idle') {
    return (
      <main className="checkout-page">
        <div className="checkout-container">
          <div className="checkout-state-card" role="status">جارٍ تحميل الحقيبة…</div>
        </div>
      </main>
    )
  }
  if (status === 'failed') {
    return (
      <main className="checkout-page">
        <div className="checkout-container">
          <div className="checkout-state-card error-message" role="alert">
            <h1>تعذر تحميل بيانات الطلب</h1>
            <p>{cartError}</p>
            <button className="text-button" onClick={() => window.location.reload()}>إعادة المحاولة</button>
          </div>
        </div>
      </main>
    )
  }
  if (!cart?.items.length) {
    return (
      <main className="checkout-page">
        <div className="checkout-container">
          <div className="checkout-state-card">
            <p>أكمل اختيارك أولاً، ثم عد لإتمام الطلب.</p>
            <Link className="cart-empty-link" href="/products">تصفح المنتجات</Link>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="checkout-page">
      <div className="checkout-container">
        <section className="checkout-header">
          <nav className="checkout-breadcrumb" aria-label="خطوات إتمام الطلب">
            <Link href="/cart">سلة المشتريات</Link>
            <span aria-hidden="true">/</span>
            <span className="is-current">بيانات التوصيل والشحن</span>
            <span aria-hidden="true">/</span>
            <span>طريقة الدفع</span>
            <span aria-hidden="true">/</span>
            <span>تأكيد الطلب الفوري</span>
          </nav>
          <div className="checkout-heading-row">
            <div className="checkout-heading">
              <span className="checkout-kicker">
                <span className="checkout-kicker-dot" aria-hidden="true" />
                شحن سريع ومباشر داخل مصر
              </span>
              <h1>إتمام الطلب وتفاصيل الشحن</h1>
            </div>
            <div className="checkout-steps" aria-label="خطوات الطلب">
              <div className="checkout-step is-active">
                <span className="checkout-step-num">١</span>
                <span>بيانات الشحن</span>
              </div>
              <span className="checkout-step-arrow" aria-hidden="true">←</span>
              <div className="checkout-step">
                <span className="checkout-step-num">٢</span>
                <span>الدفع والمعاينة</span>
              </div>
            </div>
          </div>
        </section>

        <form className="checkout-layout" onSubmit={submit}>
          <div className="checkout-form">
            <CheckoutTrustBanner />
            <DeliverySection
              form={form}
              onChange={(changes) => setForm((current) => ({ ...current, ...changes }))}
            />
            <PaymentSection />
          </div>
          <div className="checkout-summary-col">
            <CheckoutSummary cart={cart} error={error} submitting={submitting} />
          </div>
        </form>
      </div>
    </main>
  )
}
