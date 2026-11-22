'use client'

import Link from 'next/link'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { getCart, removeCartItem, setCartItemQuantity } from '@/services/cart'
import { cartFailed, cartLoaded, cartLoading, cartMutationFailed, cartMutationStarted } from '@/lib/features/cartSlice'
import { useAppDispatch, useAppSelector } from '@/lib/hooks'

export default function CartView() {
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

  async function update(operation: () => Promise<Awaited<ReturnType<typeof removeCartItem>>>) {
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
          <div className="cart-lines">
            {cart.items.map((item) => (
              <article className="cart-line" key={item.itemKey}>
                <Link href={`/products/${item.product.slug}`} className="cart-image">
                  <img src={item.product.image} alt={item.product.imageAlt} />
                </Link>
                <div className="cart-line-info">
                  <Link href={`/products/${item.product.slug}`} className="cart-product-name">{item.product.nameAr}</Link>
                  <p>{item.selectedColor.nameAr} · المقاس {item.selectedSize}</p>
                  <strong>{item.unitPrice.toLocaleString('ar-EG')} ج.م</strong>
                  <div className="quantity-control" aria-label="الكمية">
                    <button type="button" aria-label="تقليل الكمية" disabled={mutationPending || item.quantity <= 1} onClick={() => void update(() => setCartItemQuantity(item.itemKey, item.quantity - 1))}><Minus size={14} /></button>
                    <span>{item.quantity.toLocaleString('ar-EG')}</span>
                    <button type="button" aria-label="زيادة الكمية" disabled={mutationPending} onClick={() => void update(() => setCartItemQuantity(item.itemKey, item.quantity + 1))}><Plus size={14} /></button>
                  </div>
                </div>
                <div className="line-total">
                  <strong>{item.lineTotal.toLocaleString('ar-EG')} ج.م</strong>
                  <button type="button" className="remove-button" aria-label={`حذف ${item.product.nameAr}`} disabled={mutationPending} onClick={() => void update(() => removeCartItem(item.itemKey))}><Trash2 size={16} /></button>
                </div>
              </article>
            ))}
          </div>
          <aside className="cart-summary">
            <h2>ملخص الطلب</h2>
            <div><span>المجموع الفرعي</span><strong>{cart.subtotal.toLocaleString('ar-EG')} ج.م</strong></div>
            <p>يتم التحقق من السعر والمخزون عند تأكيد الطلب.</p>
            <Link className="checkout-button" href="/checkout">إتمام الطلب</Link>
            <Link href="/">متابعة التسوق</Link>
          </aside>
        </div>
      )}
    </main>
  )
}
