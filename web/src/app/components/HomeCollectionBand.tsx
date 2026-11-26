import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import type { Product } from '@/types/catalog'

export default function HomeCollectionBand({ loadState, products }: { loadState: 'loading' | 'ready' | 'failed'; products: Product[] }) {
  return (
    <section className="home-collection-band" id="story">
      <div className="page-shell home-collection-inner">
        <div className="home-collection-copy">
          <p className="home-eyebrow">تصميم وخامة</p>
          <h2>قطع مختارة.<br />تفاصيل تستحق التأمل.</h2>
          <p>استكشف صور المنتجات وتفاصيلها، واختر القطعة التي تناسب أسلوبك.</p>
          <Link className="home-text-link" href="/products">اكتشف كل المنتجات <ArrowLeft size={15} aria-hidden="true" /></Link>
        </div>
        {loadState === 'ready' && products.length > 0 ? (
          <div className="home-collection-cards">
            {products.map((product) => <CollectionCard key={product.id} product={product} />)}
          </div>
        ) : (
          <div className="home-collection-art">
            <img src="/images/editorial_architectural_photograph_of_brutalist_cairo_urban_concrete_facade.webp" alt="واجهة معمارية من القاهرة" />
            <span>H404DY — القاهرة</span>
          </div>
        )}
      </div>
    </section>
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
