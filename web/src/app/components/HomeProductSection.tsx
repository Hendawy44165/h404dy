'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import type { HomeCategory } from '../services/home'
import type { Product } from '@/types/catalog'

interface HomeProductSectionProps {
  categories: HomeCategory[]
  loadState: 'loading' | 'ready' | 'failed'
  products: Product[]
  selectedCategory: string | null
  errorMessage: string
  onCategoryChange: (category: string | null) => void
  onRetry: () => void
}

export default function HomeProductSection({
  categories,
  loadState,
  products,
  selectedCategory,
  errorMessage,
  onCategoryChange,
  onRetry,
}: HomeProductSectionProps) {
  return (
    <section className="home-section" id="categories">
      <div className="home-section-header home-catalog-header">
        <div>
          <span className="home-section-eyebrow">كتالوج الهوديز الحصري</span>
          <h2>تشكيلات حسب التصميم والخامة</h2>
        </div>

        <div className="home-category-bar" aria-label="تصنيف المنتجات">
          <button
            type="button"
            className={!selectedCategory ? 'is-selected' : ''}
            aria-pressed={!selectedCategory}
            onClick={() => onCategoryChange(null)}
          >
            الكل
          </button>
          {categories.map((category) => (
            <button
              type="button"
              key={category.slug}
              className={selectedCategory === category.name ? 'is-selected' : ''}
              aria-pressed={selectedCategory === category.name}
              onClick={() => onCategoryChange(category.name)}
            >
              {categoryLabel(category.name)}
            </button>
          ))}
        </div>
      </div>

      {loadState === 'loading' && <ProductSkeleton count={8} />}
      {loadState === 'failed' && <LoadError message={errorMessage} onRetry={onRetry} />}
      {loadState === 'ready' && products.length === 0 && (
        <p className="home-empty-state">لا توجد منتجات في هذا التصنيف حالياً.</p>
      )}
      {loadState === 'ready' && products.length > 0 && (
        <>
          <div className="home-product-grid">
            {products.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
          <p className="home-catalog-end">وصلت إلى نهاية التشكيلة المتاحة حالياً.</p>
        </>
      )}
    </section>
  )
}

function ProductSkeleton({ count }: { count: number }) {
  return (
    <div className="home-product-grid home-skeleton-grid" aria-label="جارٍ تحميل المنتجات" role="status">
      {Array.from({ length: count }, (_, index) => <div className="home-skeleton-card" key={index} />)}
    </div>
  )
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="home-load-error" role="alert">
      <p>{message}</p>
      <button type="button" onClick={onRetry}>إعادة المحاولة</button>
    </div>
  )
}

function ProductCard({ product }: { product: Product }) {
  const [selectedColorIndex, setSelectedColorIndex] = useState(0)
  const activeColor = product.colors[selectedColorIndex] ?? product.colors[0]
  const activeImage = product.gallery[selectedColorIndex] || product.image

  return (
    <article className="home-product-card">
      <div>
        <Link
          className="home-product-image"
          href={`/products/${product.slug}`}
          aria-label={`عرض ${product.nameAr}`}
        >
          <img src={activeImage} alt={product.imageAlt} loading="lazy" />
          {product.details.weight && (
            <span className="home-card-badge-right">{product.details.weight}</span>
          )}
          {product.badge && (
            <span className="home-card-badge-left">{badgeLabel(product.badge)}</span>
          )}
        </Link>

        {product.colors.length > 0 && (
          <div className="home-swatch-row">
            <span className="home-color-label">
              اللون: <b>{activeColor?.nameAr}</b>
            </span>
            <div className="home-swatches" aria-label="الألوان المتاحة">
              {product.colors.map((color, index) => (
                <button
                  key={color.name}
                  type="button"
                  title={color.nameAr}
                  aria-label={color.nameAr}
                  aria-pressed={index === selectedColorIndex}
                  className={`home-swatch-btn${index === selectedColorIndex ? ' is-active' : ''}`}
                  style={{ backgroundColor: color.hex }}
                  onClick={() => setSelectedColorIndex(index)}
                />
              ))}
            </div>
          </div>
        )}

        <Link className="home-product-name" href={`/products/${product.slug}`}>
          {product.nameAr}
        </Link>
        <p className="home-product-description">{product.descriptionAr}</p>
      </div>

      <div className="home-product-footer">
        <span className="home-price">{product.price.toLocaleString('ar-EG')} ج.م</span>
        <Link className="home-add-button" href={`/products/${product.slug}`}>
          <span>إضافة للسلة</span>
          <Plus size={15} aria-hidden="true" />
        </Link>
      </div>
    </article>
  )
}

function categoryLabel(category: string) {
  const labels: Record<string, string> = {
    'Heavyweight basics': 'أساسيات قطنية ثقيلة',
    'Utility wear': 'ملابس عملية',
    'Desert linen': 'كتان صحراوي',
    'Studio editions': 'إصدارات الاستوديو',
    Accessories: 'إكسسوارات',
  }
  return labels[category] ?? category
}

function badgeLabel(badge: string) {
  const labels: Record<string, string> = {
    'Signature piece': 'الأكثر مبيعاً',
    'New arrival': 'وصل حديثاً',
  }
  return labels[badge] ?? badge
}
