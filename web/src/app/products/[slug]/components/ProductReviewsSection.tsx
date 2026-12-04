/**
 * Product reviews section.
 * Renders a static, Arabic-language rating summary (average, distribution bars)
 * and a feed of verified customer reviews for the product detail page.
 */

import { Star } from 'lucide-react'

const PDP_REVIEWS = [
  {
    id: 'tarek',
    author: 'طارق خ.',
    location: 'مشتري موثق • المعادي، القاهرة',
    date: 'منذ يومين',
    title: 'ثقل النسيج لا يصدق — خامة 450 جرام حقيقية',
    body: 'متعود أشتري براندات ستريت وير أوروبية غالية، لكن H4O4DY عمل طفرة حقيقية في جودة القطن المصري. الهودي ثقيل جداً والكابيشون واقف ومتماسك من غير حبال شكلها عشوائي، واللون الفحمي مغسول باحترافية عالية. التوصيل للمعادي كان خلال 24 ساعة بالضبط.',
  },
  {
    id: 'sherif',
    author: 'شريف م.',
    location: 'مشتري موثق • مصر الجديدة، القاهرة',
    date: 'منذ أسبوع',
    title: 'القصّة البوكسي مضبوطة بالملي',
    body: 'استخدمت حاسبة المقاس واقترحت مقاس L وفعلاً طلع ممتاز. نزول الكتف طبيعي جداً بدون ترهل، ودفعت عن طريق إنستاباي واستلمت في الكربة تاني يوم الصبح. راحة ونعومة القطن تحسها من أول ملمس.',
  },
  {
    id: 'omar',
    author: 'عمر ز.',
    location: 'مشتري موثق • سموحة، الإسكندرية',
    date: 'منذ أسبوعين',
    title: 'ثبات المقاس تماماً بعد الغسيل البارد',
    body: 'غسلته على البارد ونشفته مفرود زي المكتوب في الإرشادات. محصلش أي انكماش في الصدر أو الأكمام، والحلقات الداخلية قطنية ناعمة وما بتطلعش وبر في التيشيرت اللي تحته.',
  },
]

const RATING_BARS = [
  { label: '5 نجوم', pct: 92 },
  { label: '4 نجوم', pct: 7 },
  { label: '3 نجوم', pct: 1 },
]

/**
 * Renders the reviews summary and review feed.
 *
 * @returns The reviews section with rating cards and review articles.
 */
export default function ProductReviewsSection() {
  return (
    <section className="pdp-reviews-section" id="reviews-anchor">
      <div className="pdp-reviews-grid">
        <div className="pdp-reviews-summary">
          <div>
            <span className="home-section-eyebrow">آراء وتقييمات العملاء</span>
            <h2 style={{ margin: '0.25rem 0 0', fontSize: '1.875rem', fontWeight: 700, color: 'var(--primary)' }}>
              تجارب واقعية وموثقة
            </h2>
          </div>

          <div className="pdp-rating-card">
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
              <span className="pdp-rating-big">4.9</span>
              <span style={{ fontSize: '0.75rem', color: 'var(--outline)' }}>/ 5.0</span>
            </div>

            <div className="pdp-rating-inline">
              <div className="pdp-stars" aria-label="تقييم 4.9 من 5">
                {Array.from({ length: 5 }, (_, idx) => (
                  <Star key={idx} size={17} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                ))}
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--on-surface-variant)', fontWeight: 500 }}>
                (128 عميل اشترى القطعة)
              </span>
            </div>

            <div className="pdp-rating-bars">
              {RATING_BARS.map((bar) => (
                <div className="pdp-rating-bar-row" key={bar.label}>
                  <span style={{ width: '3.5rem', color: 'var(--on-surface)' }}>{bar.label}</span>
                  <div className="pdp-rating-track">
                    <div className="pdp-rating-fill" style={{ width: `${bar.pct}%` }} />
                  </div>
                  <span style={{ width: '2rem', textAlign: 'left', color: 'var(--outline)' }}>{bar.pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="pdp-reviews-feed">
          {PDP_REVIEWS.map((review) => (
            <article className="pdp-review-item" key={review.id}>
              <div className="pdp-review-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <strong style={{ color: 'var(--primary)' }}>{review.author}</strong>
                  <span className="pdp-edition-pill" style={{ background: 'var(--surface-container)' }}>
                    {review.location}
                  </span>
                </div>
                <span style={{ color: 'var(--outline)' }}>{review.date}</span>
              </div>
              <div className="pdp-stars" aria-hidden="true">
                {Array.from({ length: 5 }, (_, idx) => (
                  <Star key={idx} size={14} fill="currentColor" strokeWidth={0} />
                ))}
              </div>
              <strong style={{ fontSize: '0.875rem', color: 'var(--primary)' }}>{review.title}</strong>
              <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--on-surface-variant)', lineHeight: 1.65 }}>
                {review.body}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
