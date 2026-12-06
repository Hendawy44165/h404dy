'use client'

/**
 * Shopping cart page.
 * Reads cart state from Redux, renders loading/failed/empty/populated states, and
 * hosts the cart items, guarantees, and order-summary components. Quantity and
 * removal mutations are dispatched through the shared cart slice.
 */
import Link from 'next/link'
import { CheckCircle2, ShoppingBag, Truck } from 'lucide-react'
import { getCart } from '@/services/cart'
import { cartFailed, cartLoaded, cartLoading, cartMutationFailed, cartMutationStarted } from '@/store/features/cartSlice'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import type { Cart } from '@/types/cart'
import CartGuarantees from './components/CartGuarantees'
import CartItems from './components/CartItems'
import CartSummary from './components/CartSummary'

/**
 * Formats the item-count label with correct Arabic singular/dual/plural wording.
 * @param count - Total number of items in the cart.
 * @returns A parenthesized Arabic count label.
 */
function itemCountLabel(count: number) {
  if (count === 1) return '(قطعة واحدة)'
  if (count === 2) return '(قطعتان)'
  return `(${count.toLocaleString('ar-EG')} قطع)`
}

/**
 * Renders the cart page for the current user's cart.
 * @returns The cart UI in loading, error, empty, or populated form.
 */
export default function CartPage() {
  const dispatch = useAppDispatch()
  const { cart, status, error, mutationPending } = useAppSelector((state) => state.cart)

  /**
   * Re-fetches the cart and dispatches loading/loaded/failed actions.
   * @returns A promise that resolves once the reload attempt settles.
   */
  async function reloadCart() {
    dispatch(cartLoading())
    try {
      dispatch(cartLoaded(await getCart()))
    } catch (reason) {
      dispatch(cartFailed(reason instanceof Error ? reason.message : 'تعذر تحميل الحقيبة.'))
    }
  }

  /**
   * Runs a cart mutation, marking it pending and applying the returned cart.
   * @param operation - Async cart operation (e.g. quantity change) returning the updated cart.
   * @returns A promise that resolves once the mutation settles.
   */
  async function update(operation: () => Promise<Cart>) {
    dispatch(cartMutationStarted())
    try {
      dispatch(cartLoaded(await operation()))
    } catch (reason) {
      dispatch(cartMutationFailed(reason instanceof Error ? reason.message : 'تعذر تحديث الحقيبة.'))
    }
  }

  if (status === 'idle' || status === 'loading') {
    return (
      <main className="cart-page">
        <div className="cart-container">
          <div className="cart-state-card" role="status">جارٍ تحميل الحقيبة…</div>
        </div>
      </main>
    )
  }
  if (status === 'failed' || !cart) {
    return (
      <main className="cart-page">
        <div className="cart-container">
          <div className="cart-state-card error-message" role="alert">
            <h1>تعذر تحميل الحقيبة</h1>
            <p>{error}</p>
            <button className="text-button" onClick={() => void reloadCart()}>إعادة المحاولة</button>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="cart-page">
      <div className="cart-container">
        <section className="cart-hero">
          <nav className="cart-breadcrumb" aria-label="مسار التنقل">
            <Link href="/">الرئيسية</Link>
            <span aria-hidden="true">/</span>
            <span className="is-current">حقيبة التسوق</span>
          </nav>
          <div className="cart-hero-row">
            <div className="cart-hero-title">
              <h1>سلة المشتريات</h1>
              {cart.totalItems > 0 && <span className="cart-count-label">{itemCountLabel(cart.totalItems)}</span>}
            </div>
          </div>
        </section>

        {cart.items.length === 0 ? (
          <div className="cart-empty-card">
            <span className="cart-empty-icon"><ShoppingBag size={32} aria-hidden="true" /></span>
            <p>حقيبتك فارغة حالياً.</p>
            <Link className="cart-empty-link" href="/products">تصفح المنتجات</Link>
          </div>
        ) : (
          <>
            <section className="cart-shipping-banner" aria-label="ميزة الشحن المجاني">
              <div className="cart-shipping-row">
                <div className="cart-shipping-copy">
                  <span className="cart-shipping-icon"><Truck size={20} aria-hidden="true" /></span>
                  <div>
                    <p className="cart-shipping-title">شحن مجاني لكافة محافظات مصر</p>
                    <p className="cart-shipping-sub">طلبك مؤهل للشحن المجاني حتى باب بيتك</p>
                  </div>
                </div>
                <span className="cart-shipping-badge">
                  <CheckCircle2 size={16} aria-hidden="true" />
                  تم التفعيل مجاناً
                </span>
              </div>
              <div className="cart-shipping-track" aria-hidden="true">
                <div className="cart-shipping-fill" />
              </div>
            </section>

            {error && <p className="inline-error" role="alert">{error}</p>}

            <div className="cart-layout">
              <div className="cart-main">
                <CartItems
                  items={cart.items}
                  mutationPending={mutationPending}
                  onUpdate={update}
                />
                <CartGuarantees />
              </div>
              <div className="cart-summary-col">
                <CartSummary cart={cart} />
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  )
}
