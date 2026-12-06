'use client';

/**
 * SiteHeader
 *
 * Global storefront header. Subscribes to the Redux auth and cart slices to
 * show the account entry point and cart count, and switches between the rich
 * home chrome (announcement bar, nav, icon actions) and a minimal header based
 * on the current route.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Heart, ShoppingBag, UserRound } from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import HeaderSearch from './HeaderSearch';

/**
 * SiteHeader component.
 *
 * Derives account/cart display values from the store and renders either the
 * full home header or the compact header. Also exposes the search drawer
 * toggle. The sectionHref helper keeps hash navigation home-relative.
 *
 * @returns The header markup for the active route.
 */
export default function SiteHeader() {
    const cart = useAppSelector((state) => state.cart.cart);
    const auth = useAppSelector((state) => state.auth);
    const pathname = usePathname();
    const isHome = pathname === '/';
    const [activeHomeSection, setActiveHomeSection] = useState<'categories' | 'bundles' | null>(isHome ? 'categories' : null);
    const usesHomeChrome =
        isHome || pathname === '/products' || pathname.startsWith('/products/') || pathname === '/cart' || pathname === '/checkout' || pathname === '/auth' || pathname === '/profile';
    const isRegistered = auth.user?.accountType === 'registered';
    const accountHref = isRegistered ? '/profile' : '/auth';
    const accountLabel = isRegistered ? 'حسابي' : 'تسجيل الدخول';
    /**
     * Builds a hash link that stays on the current page when already home,
     * otherwise prefixes the hash with `/` to target the home page.
     *
     * @param hash - Anchor such as `#categories`.
     * @returns The resolved href for the current route.
     */
    const sectionHref = (hash: string) => (isHome ? hash : `/${hash}`);

    useEffect(() => {
        const syncActiveSection = () => {
            if (window.location.hash === '#bundles') {
                setActiveHomeSection('bundles');
            } else if (window.location.hash === '#categories') {
                setActiveHomeSection('categories');
            } else {
                setActiveHomeSection(isHome ? 'categories' : null);
            }
        };

        syncActiveSection();
        window.addEventListener('hashchange', syncActiveSection);
        window.addEventListener('popstate', syncActiveSection);
        return () => {
            window.removeEventListener('hashchange', syncActiveSection);
            window.removeEventListener('popstate', syncActiveSection);
        };
    }, [isHome, pathname]);

    if (usesHomeChrome) {
        const itemCount = cart?.totalItems ?? 0;

        return (
            <header className="site-header home-site-header">
                {/* <div className="home-announcement-bar">
                    <div className="home-announcement-inner">
                        <div className="home-announcement-meta">
                            <span>القاهرة، مصر</span>
                            <span className="home-announcement-dot">•</span>
                            <span>الجنيه المصري (EGP)</span>
                        </div>
                        <p className="home-announcement-copy">
                            شحن مجاني لكافة محافظات مصر للطلبات فوق 1,500 ج.م &nbsp;•&nbsp; الدفع عند الاستلام مع إمكانية القياس عند الباب قبل الدفع &nbsp;•&nbsp; إنستاباي فوري
                        </p>
                        <div className="home-announcement-support">
                            <a href="https://wa.me/201000000000" target="_blank" rel="noreferrer">
                                خدمة العملاء
                            </a>
                        </div>
                    </div>
                </div> */}

                <div className="home-nav-wrap">
                    <div className="home-nav-right">
                        <Link className="home-brand-lockup" href="/" aria-label="H404DY الصفحة الرئيسية">
                            <span className="wordmark">H404DY</span>
                            {/* <span className="home-brand-cairo">CAIRO</span> */}
                        </Link>
                        <nav className="home-main-nav" aria-label="التنقل الرئيسي">
                            <Link
                                className={activeHomeSection === 'categories' ? 'is-active' : undefined}
                                href={sectionHref('#categories')}
                                onClick={() => setActiveHomeSection('categories')}
                            >
                                التشكيلات والخامات
                            </Link>
                            <Link
                                className={activeHomeSection === 'bundles' ? 'is-active' : undefined}
                                href={sectionHref('#bundles')}
                                onClick={() => setActiveHomeSection('bundles')}
                            >
                                عروض وحزم الهوديز
                            </Link>
                            {/* <Link href={sectionHref('#outfits')}>تنسيقات كاملة</Link> */}
                            {/* <Link href="/products">دليل المقاسات</Link> */}
                        </nav>
                    </div>

                    <div className="home-nav-actions">
                        <HeaderSearch inline />
                        {/* <Link className="home-icon-btn" href="/products" aria-label="المفضلة">
                            <Heart size={22} strokeWidth={1.7} aria-hidden="true" />
                        </Link> */}
                        <Link className="home-icon-btn" href={accountHref} aria-label={accountLabel}>
                            <UserRound size={22} strokeWidth={1.7} aria-hidden="true" />
                        </Link>
                        <Link className="home-bag-btn" href="/cart" aria-label={`سلة التسوق، ${itemCount} منتجات`}>
                            <ShoppingBag size={20} strokeWidth={1.7} aria-hidden="true" />
                            <span>({itemCount})</span>
                        </Link>
                    </div>
                </div>

            </header>
        );
    }

    return (
        <header className="site-header">
            <div className="header-inner page-shell">
                <Link className="wordmark" href="/" aria-label="H404DY الصفحة الرئيسية">
                    H404DY
                </Link>
                <nav className="main-nav" aria-label="التنقل الرئيسي">
                    <Link href="/">الرئيسية</Link>
                    <Link href="/products">المنتجات</Link>
                    <Link href={accountHref}>{accountLabel}</Link>
                </nav>

                <Link className="cart-link" href="/cart" aria-label={`الحقيبة، ${cart?.totalItems ?? 0} منتجات`}>
                    <ShoppingBag size={18} strokeWidth={1.6} />
                    <span>الحقيبة</span>
                    <b>{cart?.totalItems ?? '—'}</b>
                </Link>
            </div>
            <HeaderSearch />
        </header>
    );
}
