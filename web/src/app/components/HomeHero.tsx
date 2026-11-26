import Link from 'next/link'
import { ArrowLeft, ArrowUpLeft } from 'lucide-react'

const heroImage = '/images/clean_editorial_studio_flat_lay_of_an_architectural_oversized_streetwear_hoodie.webp'

export default function HomeHero() {
  return (
    <>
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
    </>
  )
}
