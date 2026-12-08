'use client';

/**
 * SiteFooter
 *
 * Global storefront footer. Picks between the rich "home chrome" footer
 * (brand, support links, quick links, payment methods) and a minimal footer
 * based on the current route. Reads the pathname only; no data fetching.
 */

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MessageSquare } from 'lucide-react';

/**
 * SiteFooter component.
 *
 * Chooses the full home-style footer for marketing/cart/checkout/account
 * routes and the compact footer elsewhere. Resolves in-page section links so
 * they work from any route.
 *
 * @returns The appropriate footer markup for the active route.
 */
export default function SiteFooter() {
    const pathname = usePathname();
    const isHome = pathname === '/';
    const usesHomeChrome =
        isHome ||
        pathname === '/products' ||
        pathname.startsWith('/products/') ||
        pathname === '/offers' ||
        pathname.startsWith('/offers/') ||
        pathname === '/cart' ||
        pathname === '/checkout' ||
        pathname === '/auth' ||
        pathname === '/profile';
    /**
     * Builds a hash link that stays on the current page when already home,
     * otherwise prefixes the hash with `/` to target the home page.
     *
     * @param hash - Anchor such as `#bundles`.
     * @returns The resolved href for the current route.
     */
    const sectionHref = (hash: string) => (isHome ? hash : `/${hash}`);

    if (usesHomeChrome) {
        return (
            <footer className="site-footer home-site-footer">
                <div className="home-footer-inner">
                    <div className="home-footer-grid">
                        <div className="home-footer-col">
                            <div className="home-footer-brand-row">
                                <Link className="wordmark" href="/">
                                    H404DY
                                </Link>
                                <span className="home-footer-brand-cairo">EGYPT</span>
                            </div>
                            <p className="home-footer-desc">هوديز شتوية مريحة مصنوعة من القطن المصري 100% في مصر. خامات ناعمة خالية من البوليستر ومناسبة للاستخدام اليومي في الشتاء.</p>
                            <a className="home-footer-wa" href="https://wa.me/201000000000" target="_blank" rel="noreferrer">
                                <MessageSquare size={16} aria-hidden="true" />
                                <span>واتساب المباشر: +20 01000000000</span>
                            </a>
                        </div>

                        <div className="home-footer-col">
                            <h4>خدمة العملاء والضمان</h4>
                            <ul className="home-footer-links">
                                <li>
                                    <Link href="/products">دليل المقاسات بالسم</Link>
                                </li>
                                <li>
                                    <Link href="/checkout">شروط القياس عند الباب</Link>
                                </li>
                                <li>
                                    <Link href="/products">سياسة الاستبدال خلال 14 يوماً</Link>
                                </li>
                                <li>
                                    <Link href="/checkout">مواعيد التوصيل ومناطق الشحن</Link>
                                </li>
                            </ul>
                        </div>

                        <div className="home-footer-col">
                            <h4>روابط سريعة</h4>
                            <ul className="home-footer-links">
                                <li>
                                    <Link href={sectionHref('#bundles')}>عروض وحزم الهوديز</Link>
                                </li>
                                <li>
                                    <Link href={sectionHref('#outfits')}>التنسيقات الكاملة</Link>
                                </li>
                                <li>
                                    <Link href={sectionHref('#categories')}>هوديز قطن شتوية</Link>
                                </li>
                                <li>
                                    <Link href="/products">جميع ألوان الهوديز</Link>
                                </li>
                            </ul>
                        </div>

                        <div className="home-footer-col">
                            <h4>طرق الدفع الآمنة</h4>
                            <p className="home-footer-desc">خيارات دفع مرنة تناسب جميع العملاء في مصر:</p>
                            <div className="home-payment-chips">
                                <span className="home-payment-chip is-bold">الدفع عند الاستلام (COD)</span>
                                <span className="home-payment-chip is-instapay">إنستاباي (InstaPay)</span>
                                <span className="home-payment-chip">ميزة (Meeza)</span>
                                <span className="home-payment-chip">فيزا وماستركارد</span>
                            </div>
                        </div>
                    </div>

                    <div className="home-footer-bottom">
                        <p>© 2026 H404DY Egypt. جميع الحقوق محفوظة.</p>
                        <p>صُممت وصُنعت بنسبة 100% من القطن المصري في مصر</p>
                    </div>
                </div>
            </footer>
        );
    }

    return (
        <footer className="site-footer">
            <div className="page-shell footer-inner">
                <Link className="wordmark" href="/">
                    H404DY<span>®</span>
                </Link>
                <p>هوديز قطن مصري مريحة للشتاء، صُنعت في مصر.</p>
                <span>© H404DY</span>
            </div>
        </footer>
    );
}
