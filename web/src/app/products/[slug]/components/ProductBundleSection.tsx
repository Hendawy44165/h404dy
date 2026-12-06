/**
 * Bundled-offer section for the product detail page.
 * Promotes a coordinated hoodie + cargo bundle and two alternative colorways,
 * wiring selection and add-to-bag actions to the parent.
 */

import { Layers } from 'lucide-react'

/**
 * Props for {@link ProductBundleSection}.
 * The active image reflects the currently selected variant; callbacks hand
 * control back to the product detail container.
 */
interface ProductBundleSectionProps {
  activeImage: string
  onSelectVariant: (variantIndex: number) => void
  onBundleAdd: () => void
}

/**
 * Renders the bundle promotion band with thumbnails, pricing, add-all CTA,
 * and paired colorway cards.
 *
 * @param props Active image, variant selection handler, and bundle add handler.
 * @param props.activeImage Image for the currently selected variant.
 * @param props.onSelectVariant Selects a colorway by index.
 * @param props.onBundleAdd Adds the bundle to the cart.
 * @returns The bundle section markup.
 */
export default function ProductBundleSection({
  activeImage,
  onSelectVariant,
  onBundleAdd,
}: ProductBundleSectionProps) {
  return (
    <section className="pdp-bundle-band">
      <div className="pdp-container">
        <div className="pdp-bundle-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span className="home-section-eyebrow">عرض التوفير المنسق • وفر أكثر</span>
              <span className="home-section-badge" style={{ marginBottom: 0 }}>وفر 350 ج.م فوراً</span>
            </div>
            <h2>طقم الشارع المتناسق: هودي ثقيل + بنطال كارجو تاكتيكال</h2>
          </div>
          <p className="home-section-subtitle" style={{ maxWidth: '24rem', marginTop: 0 }}>
            تمت موازنة النسب المعمارية للقطعتين معاً لتمنحك إطلالة شوارع متكاملة ومنسجمة تماماً مع حذاءك المفضل.
          </p>
        </div>

        <div className="pdp-bundle-bar">
          <div className="pdp-bundle-bar-left">
            <div className="pdp-bundle-thumbs">
              <div className="pdp-bundle-thumb">
                <img src={activeImage} alt="هودي 450 جرام" loading="lazy" />
              </div>
              <div className="pdp-bundle-thumb">
                <img src="/assets/sand.jpg" alt="هودي بيج صحراوي" loading="lazy" />
              </div>
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--primary)' }}>
                  حزمة الموسم المزدوجة المتكاملة
                </span>
                <span className="pdp-save-pill">خصم 10% إضافي</span>
              </div>
              <p className="home-bundle-desc" style={{ margin: '0.25rem 0 0' }}>
                هودي قطن مصري 450 جرام + بنطال كارجو تويل بكسرات هندسية
              </p>
            </div>
          </div>

          <div className="pdp-bundle-bar-right">
            <div>
              <div className="home-bundle-price-row" style={{ marginBottom: 0 }}>
                <span className="home-bundle-price">3,150 ج.م</span>
                <span className="home-bundle-old-price">3,500 ج.م</span>
              </div>
              <span style={{ fontSize: '11px', color: 'var(--secondary)', fontWeight: 700 }}>
                إجمالي التوفير: 350 ج.م
              </span>
            </div>
            <button
              type="button"
              className="pdp-add-btn"
              style={{ flex: 'none', paddingInline: '1.5rem' }}
              onClick={onBundleAdd}
            >
              <Layers size={17} aria-hidden="true" />
              <span>إضافة الحزمة بالكامل للحقيبة</span>
            </button>
          </div>
        </div>

        <div className="pdp-bundle-pairs">
          <article className="pdp-pair-card">
            <div className="pdp-pair-img">
              <img src="/assets/sand.jpg" alt="هودي بيج صحراوي" loading="lazy" />
            </div>
            <div className="pdp-pair-info">
              <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--outline)' }}>
                اللون البديل الأكثر طلباً
              </span>
              <h3>هودي بيج صحراوي مطرز</h3>
              <p>نفس خامة القطن الثقيل 450 جرام مع تطريز هندسي نافر بلون متناغم على الصدر.</p>
              <div className="pdp-pair-footer">
                <span style={{ fontWeight: 700, color: 'var(--primary)' }}>1,850 ج.م</span>
                <button type="button" className="pdp-pair-btn" onClick={() => onSelectVariant(1)}>
                  معاينة واختيار
                </button>
              </div>
            </div>
          </article>

          <article className="pdp-pair-card">
            <div className="pdp-pair-img">
              <img src="/assets/oily.jpg" alt="هودي زيتي غابات" loading="lazy" />
            </div>
            <div className="pdp-pair-info">
              <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--outline)' }}>
                إصدار التشكيلة الحضرية
              </span>
              <h3>هودي زيتي بطبعة شبكية</h3>
              <p>صبغة زيتي عميقة مستوحاة من الطبيعة مع طباعة معمارية آيزومترية ناعمة لا تتشقق.</p>
              <div className="pdp-pair-footer">
                <span style={{ fontWeight: 700, color: 'var(--primary)' }}>1,850 ج.م</span>
                <button type="button" className="pdp-pair-btn" onClick={() => onSelectVariant(2)}>
                  معاينة واختيار
                </button>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  )
}
