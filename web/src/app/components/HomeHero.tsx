/**
 * Hero / above-the-fold section for the home page.
 * Presents the brand headline, material description, service guarantees, primary
 * calls to action, and the signature hoodie photo. Purely static markup.
 */
import Link from 'next/link';
import { ArrowLeft, ArrowLeftRight, Banknote, DoorOpen, Zap } from 'lucide-react';

/** Image path for the signature hoodie shown in the hero media panel. */
const heroImage = '/assets/H404dy.jpg';

/**
 * Renders the landing hero section.
 * @returns The hero copy, guarantees, CTA links, and product photo.
 */
export default function HomeHero() {
    return (
        <section className="home-hero">
            <div className="home-hero-inner">
                <div className="home-hero-copy">
                    <div className="home-hero-pill">
                        <span className="home-hero-pill-dot" aria-hidden="true" />
                        <span>قطن مصري 100% طويل التيلة • 450 GSM</span>
                    </div>
                    <h1>
                        هوديز معمارية ثقيلة.
                        <br />
                        صُنعت في القاهرة لتدوم سنين.
                    </h1>
                    <p className="home-hero-description">
                        قصة واسعة منضبطة (Boxy Cut) بدون أي أنسجة صناعية أو بوليستر. قماش فرنش تيري منسوج بكثافة 450 جرام بالمتر المربع من أرقى قطن مصري ممشط ليمنحك ثباتاً هيكلياً ودفئاً مثالياً في كل
                        الأوقات.
                    </p>

                    <div className="home-hero-guarantees" aria-label="مميزات الطلب والتوصيل">
                        <div className="home-guarantee-item">
                            <DoorOpen className="home-guarantee-icon" size={24} strokeWidth={1.7} aria-hidden="true" />
                            <div>
                                <h4>القياس عند الباب قبل الاستلام</h4>
                                {/* <p>جرب الهودي مع المندوب وادفع فقط عند الرضا</p> */}
                            </div>
                        </div>
                        <div className="home-guarantee-item">
                            <Zap className="home-guarantee-icon" size={24} strokeWidth={1.7} aria-hidden="true" />
                            <div>
                                <h4>شحن فوري بالقاهرة والجيزة</h4>
                                {/* <p>توصيل سريع خلال 24 - 48 ساعة</p> */}
                            </div>
                        </div>
                        <div className="home-guarantee-item">
                            <Banknote className="home-guarantee-icon" size={24} strokeWidth={1.7} aria-hidden="true" />
                            <div>
                                <h4>دفع كاش أو إنستاباي</h4>
                                {/* <p>تحويل لحظي مباشر أو نقدياً عند باب البيت</p> */}
                            </div>
                        </div>
                        <div className="home-guarantee-item">
                            <ArrowLeftRight className="home-guarantee-icon" size={24} strokeWidth={1.7} aria-hidden="true" />
                            <div>
                                <h4>استبدال مقاس فوري 14 يوماً</h4>
                                {/* <p>تغيير المقاس مجاناً حتى باب منزلك</p> */}
                            </div>
                        </div>
                    </div>

                    <div className="home-hero-actions">
                        <Link className="home-btn-primary-light" href="#bundles">
                            <span>تصفح حزم وعروض الهوديز</span>
                            <ArrowLeft size={18} aria-hidden="true" />
                        </Link>
                        {/* <Link className="home-btn-outline-light" href="/products">
              جدول المقاسات بالسنتيمتر
            </Link> */}
                    </div>
                </div>

                <div className="home-hero-media">
                    <div className="home-hero-photo">
                        <img src={heroImage} alt="هودي H404DY أسود فحمي 450 جرام قطن مصري" />
                        <div className="home-photo-caption">
                            <strong>H404DY Signature Hoodie</strong>
                            <span>أسود كربوني مغسول • 450GSM</span>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
