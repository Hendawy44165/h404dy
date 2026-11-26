'use client'

import Link from 'next/link'
import { getCart, removeCartItem, setCartItemQuantity } from '@/services/cart'
import { cartFailed, cartLoaded, cartLoading, cartMutationFailed, cartMutationStarted } from '@/store/features/cartSlice'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import type { Cart } from '@/types/cart'
import CartItems from './components/CartItems'
import CartSummary from './components/CartSummary'

export default function CartPage() {
  const dispatch = useAppDispatch()
  const { cart, status, error, mutationPending } = useAppSelector((state) => state.cart)

  async function reloadCart() {
    dispatch(cartLoading())
    try {
      dispatch(cartLoaded(await getCart()))
    } catch (reason) {
      dispatch(cartFailed(reason instanceof Error ? reason.message : 'تعذر تحميل الحقيبة.'))
    }
  }

  async function update(operation: () => Promise<Cart>) {
    dispatch(cartMutationStarted())
    try {
      dispatch(cartLoaded(await operation()))
    } catch (reason) {
      dispatch(cartMutationFailed(reason instanceof Error ? reason.message : 'تعذر تحديث الحقيبة.'))
    }
  }

  if (status === 'idle' || status === 'loading') {
    return <main className="page-shell state-message">جارٍ تحميل الحقيبة…</main>
  }
  if (status === 'failed' || !cart) {
    return (
      <main className="page-shell state-message error-message" role="alert">
        <h1>تعذر تحميل الحقيبة</h1>
        <p>{error}</p>
        <button className="text-button" onClick={() => void reloadCart()}>إعادة المحاولة</button>
      </main>
    )
  }

  return (
    <main className="page-shell cart-page">
      <div className="section-heading cart-heading">
        <div><p className="eyebrow">حقيبتك</p><h1>القطع المختارة</h1></div>
        <span>{cart.totalItems.toLocaleString('ar-EG')} منتجات</span>
      </div>
      {error && <p className="inline-error" role="alert">{error}</p>}
      {cart.items.length === 0 ? (
        <div className="empty-cart">
          <p>حقيبتك فارغة حالياً.</p>
          <Link className="button-link" href="/">تصفح المنتجات</Link>
        </div>
      ) : (
        <div className="cart-layout">
          <CartItems
            items={cart.items}
            mutationPending={mutationPending}
            onUpdate={update}
          />
          <CartSummary cart={cart} />
        </div>
      )}
    </main>
  )
}
