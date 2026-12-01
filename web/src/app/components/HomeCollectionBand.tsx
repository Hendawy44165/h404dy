import Link from 'next/link'
import { Award, Layers, Shirt, ShoppingCart } from 'lucide-react'

const BLACK_HOODIE = '/images/clean_editorial_studio_flat_lay_of_an_architectural_oversized_streetwear_hoodie.webp'
const SAND_HOODIE = '/images/editorial_studio_still_life_of_a_relaxed_architectural_beige_linen_streetwear.webp'

export default function HomeCollectionBand() {
  return (
    <section className="home-outfits-band" id="outfits">
      <div className="home-section">
        <div className="home-section-header">
          <div>
            <span className="home-section-eyebrow">تنسيقات الشارع المعماري</span>
            <h2>أطقم وتنسيقات كاملة</h2>
            <p className="home-section-subtitle">
              لوكات منسقة بعناية تجمع الهودي الثقيل مع بنطال الكارجو والإكسسوارات بخصم الطقم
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
                  <img src={BLACK_HOODIE} alt="هودي H404DY" loading="lazy" />
                  <span className="home-outfit-photo-tag">هودي 450G</span>
                </div>
                <div className="home-outfit-tile" style={{ backgroundColor: '#333532' }}>
                  <Shirt size={32} strokeWidth={1.5} aria-hidden="true" />
                  <strong>بنطال كارجو</strong>
                  <span>تويل زيتي مضلع</span>
                </div>
                <div className="home-outfit-tile" style={{ backgroundColor: '#222222' }}>
                  <Award size={32} strokeWidth={1.5} aria-hidden="true" />
                  <strong>كاب معماري</strong>
                  <span>تطريز نغمي دقيق</span>
                </div>
              </div>

              <h3>تنسيق: أونيكس كوت ستريت (Onyx Street Cut)</h3>
              <p className="home-bundle-desc">
                يتضمن: هودي H404DY كربوني 450 جرام + بنطال كارجو زيتي بجيوب هندسية مجسمة + كاب تويل أسود مطرز.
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
                  <img src={SAND_HOODIE} alt="هودي بيج رملي" loading="lazy" />
                  <span className="home-outfit-photo-tag">هودي 450G</span>
                </div>
                <div className="home-outfit-tile" style={{ backgroundColor: '#2b3038' }}>
                  <Layers size={32} strokeWidth={1.5} aria-hidden="true" />
                  <strong>بنطال وايد ليج</strong>
                  <span>قطن حجري كحلي</span>
                </div>
              </div>

              <h3>تنسيق: ديزرت ستون (Desert &amp; Stone)</h3>
              <p className="home-bundle-desc">
                يتضمن: هودي البيج الصحراوي بتطريز المكعب الهندسي + بنطال بقصة مستقيمة واسعة بلون الحجر الأزرق.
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
