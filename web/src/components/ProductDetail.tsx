'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Check, ChevronLeft, ShoppingBag } from 'lucide-react'
import { addCartItem } from '@/services/cart'
import { ApiError } from '@/services/api'
import { getProduct } from '@/services/catalog'
import { cartLoaded, cartMutationFailed, cartMutationStarted } from '@/lib/features/cartSlice'
import { useAppDispatch } from '@/lib/hooks'
import type { Product } from '@/types/catalog'

export default function ProductDetail({ slug }: { slug: string }) {
  const dispatch = useAppDispatch()
  const [product, setProduct] = useState<Product | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed' | 'not-found'>('loading')
  const [error, setError] = useState('')
  const [colorIndex, setColorIndex] = useState(0)
  const [size, setSize] = useState('')
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)

  useEffect(() => {
    let active = true
    setStatus('loading')
    getProduct(slug)
      .then((data) => {
        if (!active) return
        setProduct(data)
        setSize(data.recommendedSize && data.sizes.includes(data.recommendedSize) ? data.recommendedSize : (data.sizes[0] ?? ''))
        setStatus('ready')
      })
      .catch((reason: unknown) => {
        if (!active) return
        setError(reason instanceof Error ? reason.message : 'تعذر تحميل المنتج.')
        setStatus(reason instanceof ApiError && reason.status === 404 ? 'not-found' : 'failed')
      })
    return () => {
      active = false
    }
  }, [slug])

  async function addToCart() {
    const color = product?.colors[colorIndex]
    if (!product || !color || !size) return
    setAdding(true)
    dispatch(cartMutationStarted())
    try {
      dispatch(cartLoaded(await addCartItem({
        productId: product.id,
        colorName: color.name,
        size,
        quantity: 1,
      })))
      setAdded(true)
      window.setTimeout(() => setAdded(false), 1400)
    } catch (reason) {
      dispatch(cartMutationFailed(reason instanceof Error ? reason.message : 'تعذرت إضافة المنتج إلى الحقيبة.'))
      setError(reason instanceof Error ? reason.message : 'تعذرت إضافة المنتج إلى الحقيبة.')
    } finally {
      setAdding(false)
    }
  }

  if (status === 'loading') return <main className="page-shell state-message">جارٍ تحميل المنتج…</main>
  if (status === 'not-found') return <main className="page-shell state-message"><h1>المنتج غير موجود</h1><p>{error}</p><Link className="text-link" href="/">العودة إلى المنتجات</Link></main>
  if (status === 'failed' || !product) {
    return <main className="page-shell state-message error-message" role="alert"><p>{error}</p><button className="text-button" onClick={() => window.location.reload()}>إعادة المحاولة</button></main>
  }

  const color = product.colors[colorIndex]
  const availableSizes = product.inventoryByColor?.[color?.name]

  return (
    <main className="page-shell detail-page">
      <div className="breadcrumbs"><Link href="/">الرئيسية</Link><ChevronLeft size={14} /><span>{product.nameAr}</span></div>
      <div className="detail-grid">
        <div className="detail-gallery">
          <div className="detail-main-image"><img src={product.image} alt={product.imageAlt} /></div>
          {product.gallery.filter((image) => image !== product.image).slice(0, 3).map((image) => (
            <div className="detail-thumb" key={image}><img src={image} alt={product.imageAlt} loading="lazy" /></div>
          ))}
        </div>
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
                  onClick={() => setColorIndex(index)}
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
                    onClick={() => setSize(item)}
                  >{item}</button>
                )
              })}
            </div>
          </fieldset>

          <button type="button" className="add-button detail-add" onClick={() => void addToCart()} disabled={product.inStock === false || adding || !size || !color}>
            {added ? <Check size={16} /> : <ShoppingBag size={16} />}
            {product.inStock === false ? 'غير متوفر حالياً' : adding ? 'جارٍ الإضافة…' : added ? 'أُضيف إلى الحقيبة' : 'أضف إلى الحقيبة'}
          </button>
          {error && <p className="inline-error" role="alert">{error}</p>}
          <div className="product-details">
            <h2>تفاصيل القطعة</h2>
            <p>{product.details.fit}</p>
            <p>{product.details.fabric} · {product.details.weight}</p>
            <ul>{product.details.care.map((care) => <li key={care}>{care}</li>)}</ul>
          </div>
        </section>
      </div>
    </main>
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
