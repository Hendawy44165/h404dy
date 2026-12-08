/**
 * Hero / above-the-fold section for the home page.
 * Presents the brand headline, material description, service guarantees, primary
 * calls to action, and the signature hoodie photo. Purely static markup.
 */
import Link from 'next/link';
import { ArrowLeft, ArrowLeftRight, Banknote, DoorOpen, Zap } from 'lucide-react';

/** Image path for the signature hoodie shown in the hero media panel. */
const heroImage = '/assets/black-hoodie.jpeg';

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
                        <span>قطن مصري 100% • صُنع في مصر</span>
                    </div>
                    <h1>
                        هوديز قطن مصري مريحة.
                        <br />
                        صُنعت في مصر للشتاء.
                    </h1>
                    <p className="home-hero-description">
                        هوديز شتوية مريحة بقصة واسعة مناسبة للارتداء اليومي بدون أي أنسجة صناعية أو بوليستر. مصنوعة من قطن مصري 100% ناعم ودافئ يمنحك راحة مثالية طوال فصل الشتاء.
                    </p>

                    <div className="home-hero-guarantees" aria-label="مميزات الطلب والتوصيل">
                        <div className="home-guarantee-item">
                            <DoorOpen className="home-guarantee-icon" size={24} strokeWidth={1.7} aria-hidden="true" />
                            <div>
                                <h4>القياس عند الباب قبل الاستلام</h4>
                            </div>
                        </div>
                        <div className="home-guarantee-item">
                            <Zap className="home-guarantee-icon" size={24} strokeWidth={1.7} aria-hidden="true" />
                            <div>
                                <h4>شحن فوري بالقاهرة والجيزة</h4>
                            </div>
                        </div>
                        <div className="home-guarantee-item">
                            <Banknote className="home-guarantee-icon" size={24} strokeWidth={1.7} aria-hidden="true" />
                            <div>
                                <h4>دفع كاش أو إنستاباي</h4>
                            </div>
                        </div>
                        <div className="home-guarantee-item">
                            <ArrowLeftRight className="home-guarantee-icon" size={24} strokeWidth={1.7} aria-hidden="true" />
                            <div>
                                <h4>استبدال مقاس فوري 14 يوماً</h4>
                            </div>
                        </div>
                    </div>

                    <div className="home-hero-actions">
                        <Link className="home-btn-primary-light" href="#bundles">
                            <span>تصفح حزم وعروض الهوديز</span>
                            <ArrowLeft size={18} aria-hidden="true" />
                        </Link>
                    </div>
                </div>

                <div className="home-hero-media">
                    <div className="home-hero-photo">
                        <img src={heroImage} alt="هودي H404DY أسود قطن مصري مريح للشتاء" />
                        <div className="home-photo-caption">
                            <strong>H404DY Winter Hoodie</strong>
                            <span>قطن مصري 100% • صُنع في مصر</span>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
