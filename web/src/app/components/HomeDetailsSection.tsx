import type { Product } from '@/types/catalog'

export default function HomeDetailsSection({ loadState, products }: { loadState: 'loading' | 'ready' | 'failed'; products: Product[] }) {
  return (
    <section className="home-details-section">
      <div className="page-shell">
        <div className="home-section-heading">
          <div>
            <p className="home-eyebrow">من تفاصيل المجموعة</p>
            <h2>التصميم يبدأ من التفاصيل</h2>
          </div>
          <span>معلومات القطع كما وردت في الكتالوج</span>
        </div>
        {loadState === 'ready' && products.length > 0 ? (
          <div className="home-details-grid">
            {products.slice(0, 3).map((product) => (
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
  )
}
