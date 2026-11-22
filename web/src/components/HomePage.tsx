'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowDownLeft, ArrowLeft, ArrowUpLeft } from 'lucide-react'
import { ApiError } from '@/services/api'
import { getHomeCatalog, type HomeCatalog } from '@/services/home'
import type { Product } from '@/types/catalog'

type LoadState = 'loading' | 'ready' | 'failed'

const heroImage = '/images/clean_editorial_studio_flat_lay_of_an_architectural_oversized_streetwear_hoodie.webp'

export default function HomePage() {
  const [catalog, setCatalog] = useState<HomeCatalog>({ categories: [], products: [] })
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [retryToken, setRetryToken] = useState(0)
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoadState('loading')
    setErrorMessage('')

    getHomeCatalog()
      .then((result) => {
        if (!active) return
        setCatalog(result)
        setLoadState('ready')
      })
      .catch((error: unknown) => {
        if (!active) return
        setErrorMessage(error instanceof ApiError && error.status === 501
          ? 'خدمة عرض المنتجات غير متاحة حالياً. حاول مرة أخرى لاحقاً.'
          : 'تعذر تحميل بيانات المتجر حالياً. تحقق من اتصالك وحاول مرة أخرى.')
        setLoadState('failed')
      })

    return () => {
      active = false
    }
  }, [retryToken])

  const visibleProducts = useMemo(
    () => selectedCategory
      ? catalog.products.filter((product) => product.category === selectedCategory)
      : catalog.products,
    [catalog.products, selectedCategory],
  )

  const featuredProducts = catalog.products.filter((product) => product.featured).slice(0, 3)
  const collectionProducts = catalog.products.slice(0, 2)

  return (
    <main className="home-page">
      <section className="home-hero">
        <div className="home-hero-inner page-shell">
          <div className="home-hero-copy">
            <p className="home-eyebrow">تصميم من القاهرة، بهوية هندسية</p>
            <h1>هوديز معمارية ثقيلة.<br />صُنعت في القاهرة لتدوم سنين.</h1>
            <p className="home-hero-description">
              قطع يومية مستوحاة من الخطوط المعمارية وملمس المدينة. تفاصيل مدروسة، وقصّات واضحة، وهوية تحملها معك.
            </p>
            <div className="home-hero-actions">
              <Link className="home-button home-button-light" href="#catalog">
                اكتشف المجموعة <ArrowLeft size={16} aria-hidden="true" />
              </Link>
              <Link className="home-button home-button-outline" href="/products">
                تصفّح المنتجات <ArrowUpLeft size={16} aria-hidden="true" />
              </Link>
            </div>
            <div className="home-hero-facts" aria-label="معلومات عن المجموعة">
              <span><i aria-hidden="true">✳</i> مستوحاة من القاهرة</span>
              <span><i aria-hidden="true">✳</i> قطع يومية بتصميم واضح</span>
              <span><i aria-hidden="true">✳</i> تسوّق باللغة العربية</span>
            </div>
          </div>
          <div className="home-hero-photo">
            <img src={heroImage} alt="هودي من تصميم H404DY على خلفية معمارية" />
            <div className="home-photo-caption">
              <span>H404DY / CAIRO</span>
              <span>المجموعة الحالية</span>
            </div>
          </div>
          <span className="home-hero-side-note">مصممة في مصر — H404DY</span>
        </div>
      </section>

      <div className="home-ticker" aria-label="H404DY، صُنعت في القاهرة">
        H404DY <span>✳</span> صُنعت في القاهرة <span>✳</span> ملابس مستوحاة من عالم الهندسة <span>✳</span> H404DY
      </div>

      <section className="home-section home-featured page-shell" id="collections">
        <SectionHeading eyebrow="من المجموعة الحالية" title="اختيارات من H404DY" detail="تعرّف على قطع المجموعة" />
        {loadState === 'loading' && <ProductSkeleton count={3} />}
        {loadState === 'failed' && <p className="home-empty-state">تعذّر تحميل اختيارات المجموعة.</p>}
        {loadState === 'ready' && featuredProducts.length === 0 && (
          <p className="home-empty-state">لا توجد اختيارات متاحة حالياً.</p>
        )}
        {loadState === 'ready' && featuredProducts.length > 0 && (
          <div className="home-featured-grid">
            {featuredProducts.map((product) => <FeaturedCard key={product.id} product={product} />)}
          </div>
        )}
      </section>

      <section className="home-collection-band" id="story">
        <div className="page-shell home-collection-inner">
          <div className="home-collection-copy">
            <p className="home-eyebrow">تصميم وخامة</p>
            <h2>قطع مختارة.<br />تفاصيل تستحق التأمل.</h2>
            <p>استكشف صور المنتجات وتفاصيلها، واختر القطعة التي تناسب أسلوبك.</p>
            <Link className="home-text-link" href="/products">اكتشف كل المنتجات <ArrowLeft size={15} aria-hidden="true" /></Link>
          </div>
          {loadState === 'ready' && collectionProducts.length > 0 ? (
            <div className="home-collection-cards">
              {collectionProducts.map((product) => <CollectionCard key={product.id} product={product} />)}
            </div>
          ) : (
            <div className="home-collection-art">
              <img src="/images/editorial_architectural_photograph_of_brutalist_cairo_urban_concrete_facade.webp" alt="واجهة معمارية من القاهرة" />
              <span>H404DY — القاهرة</span>
            </div>
          )}
        </div>
      </section>

      <section className="home-section home-products page-shell" id="catalog">
        <SectionHeading eyebrow="تسوّق حسب التصميم والخامة" title="تشكيلات حسب التصميم والخامة" detail="اكتشف تفاصيل كل قطعة" />
        <div className="home-category-bar" aria-label="تصنيف المنتجات">
          <button
            type="button"
            className={!selectedCategory ? 'is-selected' : ''}
            aria-pressed={!selectedCategory}
            onClick={() => setSelectedCategory(null)}
          >
            كل المنتجات
          </button>
          {catalog.categories.map((category) => (
            <button
              type="button"
              key={category.slug}
              className={selectedCategory === category.name ? 'is-selected' : ''}
              aria-pressed={selectedCategory === category.name}
              onClick={() => setSelectedCategory(category.name)}
            >
              {categoryLabel(category.name)}
            </button>
          ))}
        </div>
        {loadState === 'loading' && <ProductSkeleton count={8} />}
        {loadState === 'failed' && <LoadError message={errorMessage} onRetry={() => setRetryToken((token) => token + 1)} />}
        {loadState === 'ready' && visibleProducts.length === 0 && (
          <p className="home-empty-state">لا توجد منتجات في هذا التصنيف حالياً.</p>
        )}
        {loadState === 'ready' && visibleProducts.length > 0 && (
          <div className="home-product-grid">
            {visibleProducts.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        )}
        {loadState === 'ready' && visibleProducts.length > 0 && (
          <Link className="home-view-all" href="/products">عرض كل المنتجات <ArrowLeft size={15} aria-hidden="true" /></Link>
        )}
      </section>

      <section className="home-details-section">
        <div className="page-shell">
          <SectionHeading eyebrow="من تفاصيل المجموعة" title="التصميم يبدأ من التفاصيل" detail="معلومات القطع كما وردت في الكتالوج" />
          {loadState === 'ready' && catalog.products.length > 0 ? (
            <div className="home-details-grid">
              {catalog.products.slice(0, 3).map((product) => (
                <article className="home-detail-note" key={product.id}>
                  <span className="home-detail-stars" aria-hidden="true">✳ ✳ ✳</span>
                  <p>{product.descriptionAr}</p>
                  <span>{product.nameAr}</span>
                </article>
              ))}
            </div>
          ) : loadState === 'failed' ? (
            <p className="home-empty-state">تعذّر تحميل تفاصيل المجموعة.</p>
          ) : (
            <div className="home-details-grid" aria-hidden="true">
              {[0, 1, 2].map((item) => <div className="home-detail-note home-detail-placeholder" key={item} />)}
            </div>
          )}
        </div>
      </section>
    </main>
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

function CollectionCard({ product }: { product: Product }) {
  return (
    <Link className="home-collection-card" href={`/products/${product.slug}`}>
      <img src={product.image} alt={product.imageAlt} loading="lazy" />
      <span>{categoryLabel(product.category)}</span>
      <strong>{product.nameAr}</strong>
      <i><ArrowLeft size={14} aria-hidden="true" /></i>
    </Link>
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
