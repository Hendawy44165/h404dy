/**
 * Featured bundles section ("exclusive offers").
 * Renders three static hoodie bundle cards with imagery, pricing, and links
 * to each offer's dedicated landing page.
 */

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { OFFER_BUNDLES } from '@/lib/offers';

/**
 * Renders the bundle offers section, including the "popular" highlight card.
 * @returns The featured bundles UI.
 */
export default function HomeFeatured() {
    return (
        <section className="home-section" id="bundles">
            <div className="home-section-header">
                <div>
                    <div className="home-section-badge">وفر حتى 700 ج.م</div>
                    <h2>عروض حصرية وحزم الهوديز</h2>
                </div>
            </div>

            <div className="home-bundles-grid">
                {OFFER_BUNDLES.map((bundle) => (
                    <article key={bundle.id} className={`home-bundle-card${bundle.popular ? ' is-popular' : ''}`}>
                        {bundle.popular && <div className="home-bundle-popular-pill">الأكثر طلباً في مصر</div>}

                        <div>
                            <div className="home-bundle-top">
                                <span className="home-bundle-tag">{bundle.tag}</span>
                                <span className="home-bundle-save">{bundle.savings}</span>
                            </div>

                            <div className={`home-bundle-thumbs cols-${bundle.components.length}`}>
                                {bundle.components.map((item) => (
                                    <div className="home-bundle-thumb" key={item.productId}>
                                        <img src={item.image} alt={item.imageAlt} loading="lazy" />
                                    </div>
                                ))}
                            </div>

                            <h3>{bundle.title}</h3>
                            <p className="home-bundle-desc">{bundle.description}</p>
                        </div>

                        <div className="home-bundle-footer">
                            <div className="home-bundle-price-row">
                                <span className="home-bundle-price">{bundle.price}</span>
                                <span className="home-bundle-old-price">{bundle.originalPrice}</span>
                            </div>
                            <Link className="home-bundle-cta" href={`/offers/${bundle.id}`}>
                                <span>{bundle.cta}</span>
                                <ArrowLeft size={18} aria-hidden="true" />
                            </Link>
                        </div>
                    </article>
                ))}
            </div>
        </section>
    );
}
