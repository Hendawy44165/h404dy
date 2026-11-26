import { Check, ShoppingBag } from 'lucide-react'
import type { Product } from '@/types/catalog'

interface ProductPurchaseInfoProps {
  product: Product
  colorIndex: number
  size: string
  adding: boolean
  added: boolean
  error: string
  onColorChange: (index: number) => void
  onSizeChange: (size: string) => void
  onAddToCart: () => void
}

export default function ProductPurchaseInfo({
  product,
  colorIndex,
  size,
  adding,
  added,
  error,
  onColorChange,
  onSizeChange,
  onAddToCart,
}: ProductPurchaseInfoProps) {
  const color = product.colors[colorIndex]
  const availableSizes = product.inventoryByColor?.[color?.name]

  return (
    <section className="detail-info">
      <p className="eyebrow">{product.badge ? badgeLabel(product.badge) : categoryLabel(product.category)}</p>
      <h1>{product.nameAr}</h1>
      <p className="detail-price">{product.price.toLocaleString('ar-EG')} ج.م
        {product.originalPrice > product.price && <del>{product.originalPrice.toLocaleString('ar-EG')} ج.م</del>}
      </p>
      <p className="detail-description">{product.descriptionAr}</p>

      <fieldset className="variant-group">
        <legend>اللون: <strong>{color?.nameAr}</strong></legend>
        <div className="color-options">
          {product.colors.map((item, index) => (
            <button
              type="button"
              key={item.name}
              className={index === colorIndex ? 'color-option selected' : 'color-option'}
              style={{ backgroundColor: item.hex }}
              aria-label={item.nameAr}
              aria-pressed={index === colorIndex}
              onClick={() => onColorChange(index)}
            />
          ))}
        </div>
      </fieldset>

      <fieldset className="variant-group">
        <legend>المقاس{product.recommendedSize ? ` · المقاس المقترح ${product.recommendedSize}` : ''}</legend>
        <div className="size-options">
          {product.sizes.map((item) => {
            const outOfStock = availableSizes ? (availableSizes[item] ?? 0) < 1 : false
            return (
              <button
                type="button"
                key={item}
                className={size === item ? 'size-option selected' : 'size-option'}
                aria-pressed={size === item}
                disabled={outOfStock}
                onClick={() => onSizeChange(item)}
              >{item}</button>
            )
          })}
        </div>
      </fieldset>

      <button type="button" className="add-button detail-add" onClick={onAddToCart} disabled={product.inStock === false || adding || !size || !color}>
        {added ? <Check size={16} /> : <ShoppingBag size={16} />}
        {product.inStock === false ? 'غير متوفر حالياً' : adding ? 'جارٍ الإضافة…' : added ? 'أُضيف إلى الحقيبة' : 'أضف إلى الحقيبة'}
      </button>
      {error && <p className="inline-error" role="alert">{error}</p>}
      <ProductSpecifications product={product} />
    </section>
  )
}

function ProductSpecifications({ product }: { product: Product }) {
  return (
    <div className="product-details">
      <h2>تفاصيل القطعة</h2>
      <p>{product.details.fit}</p>
      <p>{product.details.fabric} · {product.details.weight}</p>
      <ul>{product.details.care.map((care) => <li key={care}>{care}</li>)}</ul>
    </div>
  )
}

function categoryLabel(category: string) {
  const labels: Record<string, string> = {
    'Heavyweight basics': 'أساسيات قطنية ثقيلة',
    'Utility wear': 'ملابس عملية',
    'Desert linen': 'كتان صحراوي',
  }
  return labels[category] ?? 'المنتجات'
}

function badgeLabel(badge: string) {
  const labels: Record<string, string> = {
    'Signature piece': 'قطعة مميزة',
    'New arrival': 'وصل حديثاً',
  }
  return labels[badge] ?? 'قطعة مختارة'
}
