import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import type { Product } from '@/types/catalog'

export default function HomeFeatured({ loadState, products }: { loadState: 'loading' | 'ready' | 'failed'; products: Product[] }) {
  return (
    <section className="home-section home-featured page-shell" id="collections">
      <SectionHeading eyebrow="من المجموعة الحالية" title="اختيارات من H404DY" detail="تعرّف على قطع المجموعة" />
      {loadState === 'loading' && <ProductSkeleton count={3} />}
      {loadState === 'failed' && <p className="home-empty-state">تعذّر تحميل اختيارات المجموعة.</p>}
      {loadState === 'ready' && products.length === 0 && (
        <p className="home-empty-state">لا توجد اختيارات متاحة حالياً.</p>
      )}
      {loadState === 'ready' && products.length > 0 && (
        <div className="home-featured-grid">
          {products.map((product) => <FeaturedCard key={product.id} product={product} />)}
        </div>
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

function FeaturedCard({ product }: { product: Product }) {
  return (
    <article className="home-featured-card">
      <Link href={`/products/${product.slug}`} className="home-featured-image" aria-label={`عرض ${product.nameAr}`}>
        <img src={product.image} alt={product.imageAlt} loading="lazy" />
        <span className="home-card-badge">{product.badge ? badgeLabel(product.badge) : 'من المجموعة'}</span>
      </Link>
      <div className="home-featured-info">
        <span className="home-card-category">{categoryLabel(product.category)}</span>
        <Link href={`/products/${product.slug}`}><h3>{product.nameAr}</h3></Link>
        <ProductPrice product={product} />
        <Link className="home-card-button" href={`/products/${product.slug}`}>اختر اللون والمقاس <ArrowLeft size={14} aria-hidden="true" /></Link>
      </div>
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
