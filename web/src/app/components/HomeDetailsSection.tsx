/**
 * Customer reviews / social proof section for the home page.
 * Displays a static list of verified-buyer testimonials with star ratings.
 */
import { Star } from 'lucide-react'

/** Static verified-buyer reviews rendered in the reviews grid. */
const REVIEWS = [
  {
    id: 'omar',
    quote:
      '"الهودي وزنه 450 جرام حقيقي وثابت جداً، الكابيشون واقف من غير ما ينام، والأهم إني جربت المقاس واللارج طلع مظبوط قبل ما أدفع للمندوب في التجمع."',
    author: 'عمر كمال • القاهرة الجديدة',
  },
  {
    id: 'yasmin',
    quote:
      '"أول براند مصري يعمل جودة قطن تنافس البراندات العالمية، بدون أي بوليستر رخيص. أخذت حزمة التريو وفرت 700 جنيه وتوصيلهم سريع جداً."',
    author: 'ياسمين ممدوح • الزمالك',
  },
  {
    id: 'karim',
    quote:
      '"دفعت بإنستاباي في ثانية واستلمت تاني يوم في الشيخ زايد. الخياطة مقفولة والقطن تقيل وناعم من جوة، شغل محترم جداً."',
    author: 'كريم سامي • الشيخ زايد',
  },
]

/**
 * Renders the reviews section header and testimonial cards.
 * @returns The reviews/detail section UI.
 */
export default function HomeDetailsSection() {
  return (
    <section className="home-section">
      <div className="home-reviews-header">
        <span className="home-section-eyebrow">تجارب عملاء القاهرة والمحافظات</span>
        <h2>آراء مقتني قطع H404DY</h2>
        <p>تقييم عام 4.9 من 5 استناداً لأكثر من 1,400 طلب مكتمل</p>
      </div>

      <div className="home-reviews-grid">
        {REVIEWS.map((review) => (
          <article className="home-review-card" key={review.id}>
            <div>
              <div className="home-review-stars" aria-label="تقييم 5 من 5 نجوم">
                {Array.from({ length: 5 }, (_, idx) => (
                  <Star key={idx} size={15} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                ))}
              </div>
              <p className="home-review-quote">{review.quote}</p>
            </div>
            <div className="home-review-footer">
              <span className="home-review-author">{review.author}</span>
              <span className="home-review-verified">مشتري موثق</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
