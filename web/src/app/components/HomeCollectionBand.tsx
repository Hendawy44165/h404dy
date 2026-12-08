/**
 * "Complete outfits" collection band section.
 * Presents two static curated outfit bundles with imagery, pricing, savings, and
 * call-to-action links to the products page.
 */
import Link from 'next/link'
import { Award, Layers, Shirt, ShoppingCart } from 'lucide-react'

/** Static image path for the black hoodie used in the first outfit. */
const BLACK_HOODIE = '/assets/black-hoodie.jpeg'
/** Static image path for the green hoodie used in the second outfit. */
const GREEN_HOODIE = '/assets/green-hoodie.jpeg'

/**
 * Renders the outfits collection section with two bundle cards.
 * @returns The outfits band UI with outfit photos, descriptions, and prices.
 */
export default function HomeCollectionBand() {
  return (
    <section className="home-outfits-band" id="outfits">
      <div className="home-section">
        <div className="home-section-header">
          <div>
            <span className="home-section-eyebrow">تنسيقات شتوية مريحة</span>
            <h2>أطقم وتنسيقات كاملة</h2>
            <p className="home-section-subtitle">
              لوكات منسقة بعناية تجمع الهودي القطن المصري المريح مع بنطال الكارجو والإكسسوارات بخصم الطقم
            </p>
          </div>
          <span className="home-section-aside home-section-aside-muted">
            توفير تلقائي عند طلب التنسيق كاملاً
          </span>
        </div>

        <div className="home-outfits-grid">
          <article className="home-outfit-card">
            <div>
              <div className="home-bundle-top">
                <span className="home-bundle-tag">طقم كامل 3 قطع</span>
                <span className="home-bundle-save">وفر 550 ج.م</span>
              </div>

              <div className="home-outfit-items cols-3">
                <div className="home-outfit-photo">
                  <img src={BLACK_HOODIE} alt="هودي أسود" loading="lazy" />
                  <span className="home-outfit-photo-tag">قطن مصري</span>
                </div>
                <div className="home-outfit-tile" style={{ backgroundColor: '#333532' }}>
                  <Shirt size={32} strokeWidth={1.5} aria-hidden="true" />
                  <strong>بنطال كارجو</strong>
                  <span>قطن مريح</span>
                </div>
                <div className="home-outfit-tile" style={{ backgroundColor: '#222222' }}>
                  <Award size={32} strokeWidth={1.5} aria-hidden="true" />
                  <strong>كاب قطن</strong>
                  <span>تصميم بسيط</span>
                </div>
              </div>

              <h3>تنسيق الشتاء: الهودي الأسود</h3>
              <p className="home-bundle-desc">
                يتضمن: هودي أسود من القطن المصري 100% + بنطال كارجو مريح + كاب قطن أسود.
              </p>
            </div>

            <div className="home-outfit-footer">
              <div>
                <span className="home-outfit-price-label">سعر الطقم الكامل</span>
                <div className="home-bundle-price-row" style={{ marginBottom: 0 }}>
                  <span className="home-bundle-price">3,400 ج.م</span>
                  <span className="home-bundle-old-price">3,950 ج.م</span>
                </div>
              </div>
              <Link className="home-outfit-cta" href="/products">
                <span>طلب الطقم كامل</span>
                <ShoppingCart size={16} aria-hidden="true" />
              </Link>
            </div>
          </article>

          <article className="home-outfit-card">
            <div>
              <div className="home-bundle-top">
                <span className="home-bundle-tag">طقم كامل قطعتين</span>
                <span className="home-bundle-save">وفر 400 ج.م</span>
              </div>

              <div className="home-outfit-items cols-2">
                <div className="home-outfit-photo">
                  <img src={GREEN_HOODIE} alt="هودي أخضر" loading="lazy" />
                  <span className="home-outfit-photo-tag">قطن مصري</span>
                </div>
                <div className="home-outfit-tile" style={{ backgroundColor: '#2b3038' }}>
                  <Layers size={32} strokeWidth={1.5} aria-hidden="true" />
                  <strong>بنطال وايد ليج</strong>
                  <span>قطن مصري مريح</span>
                </div>
              </div>

              <h3>تنسيق الشتاء: الهودي الأخضر</h3>
              <p className="home-bundle-desc">
                يتضمن: هودي أخضر من القطن المصري 100% + بنطال بقصة مريحة للشتاء.
              </p>
            </div>

            <div className="home-outfit-footer">
              <div>
                <span className="home-outfit-price-label">سعر الطقم الكامل</span>
                <div className="home-bundle-price-row" style={{ marginBottom: 0 }}>
                  <span className="home-bundle-price">2,800 ج.م</span>
                  <span className="home-bundle-old-price">3,200 ج.م</span>
                </div>
              </div>
              <Link className="home-outfit-cta" href="/products">
                <span>طلب الطقم كامل</span>
                <ShoppingCart size={16} aria-hidden="true" />
              </Link>
            </div>
          </article>
        </div>
      </div>
    </section>
  )
}
