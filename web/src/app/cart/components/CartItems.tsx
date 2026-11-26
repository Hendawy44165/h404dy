import Link from 'next/link'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { removeCartItem, setCartItemQuantity } from '@/services/cart'
import type { Cart } from '@/types/cart'

interface CartItemsProps {
  items: Cart['items']
  mutationPending: boolean
  onUpdate: (operation: () => Promise<Cart>) => void
}

export default function CartItems({ items, mutationPending, onUpdate }: CartItemsProps) {
  return (
    <div className="cart-lines">
      {items.map((item) => (
        <article className="cart-line" key={item.itemKey}>
          <Link href={`/products/${item.product.slug}`} className="cart-image">
            <img src={item.product.image} alt={item.product.imageAlt} />
          </Link>
          <div className="cart-line-info">
            <Link href={`/products/${item.product.slug}`} className="cart-product-name">{item.product.nameAr}</Link>
            <p>{item.selectedColor.nameAr} · المقاس {item.selectedSize}</p>
            <strong>{item.unitPrice.toLocaleString('ar-EG')} ج.م</strong>
            <div className="quantity-control" aria-label="الكمية">
              <button type="button" aria-label="تقليل الكمية" disabled={mutationPending || item.quantity <= 1} onClick={() => onUpdate(() => setCartItemQuantity(item.itemKey, item.quantity - 1))}><Minus size={14} /></button>
              <span>{item.quantity.toLocaleString('ar-EG')}</span>
              <button type="button" aria-label="زيادة الكمية" disabled={mutationPending} onClick={() => onUpdate(() => setCartItemQuantity(item.itemKey, item.quantity + 1))}><Plus size={14} /></button>
            </div>
          </div>
          <div className="line-total">
            <strong>{item.lineTotal.toLocaleString('ar-EG')} ج.م</strong>
            <button type="button" className="remove-button" aria-label={`حذف ${item.product.nameAr}`} disabled={mutationPending} onClick={() => onUpdate(() => removeCartItem(item.itemKey))}><Trash2 size={16} /></button>
          </div>
        </article>
      ))}
    </div>
  )
}
