/**
 * Cart line-items list component.
 * Renders each cart item with product media, selected color/size, line totals, and
 * quantity/remove controls that delegate mutations to the parent via onUpdate.
 */
import Link from 'next/link'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { removeCartItem, setCartItemQuantity } from '@/services/cart'
import type { Cart } from '@/types/cart'

/** Props for the cart items list. */
interface CartItemsProps {
  items: Cart['items']
  mutationPending: boolean
  onUpdate: (operation: () => Promise<Cart>) => void
}

/**
 * Renders the cart items card with quantity and removal controls.
 * @param items - Cart line items to render.
 * @param mutationPending - Whether a cart mutation is in flight, disabling controls.
 * @param onUpdate - Callback running a cart mutation and applying its result.
 * @returns The list of cart item cards.
 */
export default function CartItems({ items, mutationPending, onUpdate }: CartItemsProps) {
  return (
    <div className="cart-items-card">
      {items.map((item) => (
        <article className="cart-item-card" key={item.itemKey}>
          <Link href={`/products/${item.product.slug}`} className="cart-item-media" aria-label={`عرض ${item.product.nameAr}`}>
            <img src={item.product.image} alt={item.product.imageAlt} />
          </Link>

          <div className="cart-item-body">
            <div className="cart-item-head">
              <div>
                <Link href={`/products/${item.product.slug}`} className="cart-item-name">{item.product.nameAr}</Link>
                <div className="cart-item-chips">
                  <span className="cart-chip">اللون: {item.selectedColor.nameAr}</span>
                  <span className="cart-chip">المقاس: {item.selectedSize}</span>
                </div>
              </div>
              <div className="cart-item-price">
                <strong className="cart-item-line-total">{item.lineTotal.toLocaleString('ar-EG')} ج.م</strong>
                <span className="cart-item-unit">{item.unitPrice.toLocaleString('ar-EG')} ج.م للقطعة</span>
              </div>
            </div>

            <div className="cart-item-actions">
              <div className="cart-qty" aria-label="الكمية">
                <button
                  type="button"
                  aria-label="تقليل الكمية"
                  disabled={mutationPending || item.quantity <= 1}
                  onClick={() => onUpdate(() => setCartItemQuantity(item.itemKey, item.quantity - 1))}
                >
                  <Minus size={14} aria-hidden="true" />
                </button>
                <span>{item.quantity.toLocaleString('ar-EG')}</span>
                <button
                  type="button"
                  aria-label="زيادة الكمية"
                  disabled={mutationPending}
                  onClick={() => onUpdate(() => setCartItemQuantity(item.itemKey, item.quantity + 1))}
                >
                  <Plus size={14} aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                className="cart-remove"
                aria-label={`حذف ${item.product.nameAr}`}
                disabled={mutationPending}
                onClick={() => onUpdate(() => removeCartItem(item.itemKey))}
              >
                <Trash2 size={16} aria-hidden="true" />
                <span>حذف</span>
              </button>
            </div>
          </div>
        </article>
      ))}
    </div>
  )
}
