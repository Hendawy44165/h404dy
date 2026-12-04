'use client'

/**
 * Home catalog grid component.
 * Loads the product list from the catalog service into Redux on mount and renders
 * loading, error, empty, and populated states for the curated product grid.
 */
import { useEffect } from 'react'
import Link from 'next/link'
import { ArrowLeft, SlidersHorizontal } from 'lucide-react'
import { getProducts } from '@/services/catalog'
import { catalogFailed, catalogLoaded, catalogLoading } from '@/store/features/catalogSlice'
import { useAppDispatch, useAppSelector } from '@/store/hooks'

/**
 * Fetches products once and renders the responsive catalog card grid.
 * @returns The catalog section with state-aware product listing.
 */
export default function Catalog() {
  const dispatch = useAppDispatch()
  const { products, status, error } = useAppSelector((state) => state.catalog)
  useEffect(() => {
    let active = true
    dispatch(catalogLoading())
    getProducts()
      .then((page) => {
        if (active) dispatch(catalogLoaded(page.items))
      })
      .catch((reason: unknown) => {
        if (active) {
          dispatch(catalogFailed(reason instanceof Error ? reason.message : 'تعذر تحميل المنتجات.'))
        }
      })
    return () => {
      active = false
    }
  }, [dispatch])

  return (
    <section className="catalog-section page-shell" id="catalog">
      <div className="section-heading">
        <div>
          <p className="eyebrow">المجموعة الحالية</p>
          <h2>قطع مصممة لتبقى</h2>
        </div>
        <span>منتجات مختارة بعناية</span>
      </div>
      {status === 'loading' && <p className="state-message" role="status">جارٍ تحميل المنتجات…</p>}
      {status === 'failed' && (
        <div className="state-message error-message" role="alert">
          <p>{error}</p>
          <button type="button" className="text-button" onClick={() => window.location.reload()}>إعادة المحاولة</button>
        </div>
      )}
      {status === 'succeeded' && products.length === 0 && (
        <p className="state-message">لا توجد منتجات متاحة حالياً.</p>
      )}
      {status === 'succeeded' && products.length > 0 && (
        <div className="product-grid">
          {products.map((product) => (
            <article className="product-card" key={product.id}>
              <Link className="product-image" href={`/products/${product.slug}`} aria-label={`عرض ${product.nameAr}`}>
                <img src={product.image} alt={product.imageAlt} loading="lazy" />
                {product.badge && <span className="product-badge">{badgeLabel(product.badge)}</span>}
              </Link>
              <div className="product-meta">
                <span>{categoryLabel(product.category)}</span>
                <span>{weightLabel(product.details.weight)}</span>
              </div>
              <Link className="product-name" href={`/products/${product.slug}`}>{product.nameAr}</Link>
              <div className="product-bottom">
                <div className="price">
                  <strong>{product.price.toLocaleString('ar-EG')} ج.م</strong>
                  {product.originalPrice > product.price && (
                    <del>{product.originalPrice.toLocaleString('ar-EG')} ج.م</del>
                  )}
                </div>
                <div className="swatches" aria-label="الألوان المتاحة">
                  {product.colors.map((color) => (
                    <span key={color.name} style={{ backgroundColor: color.hex }} title={color.nameAr} />
                  ))}
                </div>
              </div>
              <Link
                className={`add-button${product.inStock === false ? ' unavailable-link' : ''}`}
                href={`/products/${product.slug}`}
                aria-disabled={product.inStock === false}
                onClick={(event) => {
                  if (product.inStock === false) event.preventDefault()
                }}
              >
                <SlidersHorizontal size={15} />
                {product.inStock === false ? 'غير متوفر حالياً' : 'اختر اللون والمقاس'}
              </Link>
            </article>
          ))}
        </div>
      )}
      {status === 'succeeded' && products.length > 0 && (
        <Link className="catalog-more" href="#catalog">تصفح المجموعة <ArrowLeft size={15} /></Link>
      )}
    </section>
  )
}

/**
 * Maps an English category value to its Arabic display label.
 * @param category - Raw category name from the product data.
 * @returns The localized label, defaulting to a generic "products" label.
 */
function categoryLabel(category: string) {
  const labels: Record<string, string> = {
    'Heavyweight basics': 'أساسيات قطنية ثقيلة',
    'Utility wear': 'ملابس عملية',
    'Desert linen': 'كتان صحراوي',
  }
  return labels[category] ?? 'المنتجات'
}

/**
 * Localizes a product weight label, translating the medium-weight value.
 * @param weight - Raw weight descriptor from the product details.
 * @returns The Arabic or unchanged weight label.
 */
function weightLabel(weight: string) {
  return weight === 'Medium weight' ? 'وزن متوسط' : weight
}

/**
 * Maps a product badge value to its Arabic display label.
 * @param badge - Raw badge identifier from the product data.
 * @returns The localized badge label, defaulting to a generic "selected piece" label.
 */
function badgeLabel(badge: string) {
  const labels: Record<string, string> = {
    'Signature piece': 'قطعة مميزة',
    'New arrival': 'وصل حديثاً',
  }
  return labels[badge] ?? 'قطعة مختارة'
}
