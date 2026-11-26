import Link from 'next/link'
import { ArrowDownLeft, ArrowLeft } from 'lucide-react'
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
    <section className="home-section home-products page-shell" id="catalog">
      <SectionHeading eyebrow="تسوّق حسب التصميم والخامة" title="تشكيلات حسب التصميم والخامة" detail="اكتشف تفاصيل كل قطعة" />
      <div className="home-category-bar" aria-label="تصنيف المنتجات">
        <button
          type="button"
          className={!selectedCategory ? 'is-selected' : ''}
          aria-pressed={!selectedCategory}
          onClick={() => onCategoryChange(null)}
        >
          كل المنتجات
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
      {loadState === 'loading' && <ProductSkeleton count={8} />}
      {loadState === 'failed' && <LoadError message={errorMessage} onRetry={onRetry} />}
      {loadState === 'ready' && products.length === 0 && (
        <p className="home-empty-state">لا توجد منتجات في هذا التصنيف حالياً.</p>
      )}
      {loadState === 'ready' && products.length > 0 && (
        <div className="home-product-grid">
          {products.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      )}
      {loadState === 'ready' && products.length > 0 && (
        <Link className="home-view-all" href="/products">عرض كل المنتجات <ArrowLeft size={15} aria-hidden="true" /></Link>
      )}
    </section>
  )
}

function SectionHeading({ eyebrow, title, detail }: { eyebrow: string; title: string; detail: string }) {
  return (
    <div className="home-section-heading">
      <div>
        <p className="home-eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
      </div>
      <span>{detail}</span>
    </div>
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
  return (
    <article className="home-product-card">
      <Link className="home-product-image" href={`/products/${product.slug}`} aria-label={`عرض ${product.nameAr}`}>
        <img src={product.image} alt={product.imageAlt} loading="lazy" />
        {product.badge && <span className="home-card-badge">{badgeLabel(product.badge)}</span>}
      </Link>
      <div className="home-product-meta">
        <span>{categoryLabel(product.category)}</span>
        <span>{product.details.weight}</span>
      </div>
      <Link className="home-product-name" href={`/products/${product.slug}`}>{product.nameAr}</Link>
      <p className="home-product-description">{product.descriptionAr}</p>
      <div className="home-product-bottom">
        <ProductPrice product={product} />
        <div className="home-swatches" aria-label="الألوان المتاحة">
          {product.colors.map((color) => (
            <span key={color.name} style={{ backgroundColor: color.hex }} title={color.nameAr} />
          ))}
        </div>
      </div>
      <Link className="home-add-button" href={`/products/${product.slug}`}>
        اختر اللون والمقاس <ArrowDownLeft size={14} aria-hidden="true" />
      </Link>
    </article>
  )
}

function ProductPrice({ product }: { product: Product }) {
  return (
    <span className="home-price">
      <strong>{product.price.toLocaleString('ar-EG')} ج.م</strong>
      {product.originalPrice > product.price && <del>{product.originalPrice.toLocaleString('ar-EG')} ج.م</del>}
    </span>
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
    'Signature piece': 'قطعة مميزة',
    'New arrival': 'وصل حديثاً',
  }
  return labels[badge] ?? badge
}
