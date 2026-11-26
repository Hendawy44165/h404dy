'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShoppingBag } from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import HeaderSearch from './HeaderSearch';

export default function SiteHeader() {
    const cart = useAppSelector((state) => state.cart.cart);
    const isHome = usePathname() === '/';

    return (
        <>
            <header className={`site-header${isHome ? ' home-site-header' : ''}`}>
                <div className="header-inner page-shell">
                    <Link className="wordmark" href="/" aria-label="H404DY الصفحة الرئيسية">
                        H404DY
                    </Link>
                    <nav className="main-nav" aria-label="التنقل الرئيسي">
                        {isHome ? (
                            <>
                                <Link href="#catalog">تسوق حسب الخامة</Link>
                                <Link href="#collections">اختياراتنا</Link>
                                <Link href="#story">عن المجموعة</Link>
                            </>
                        ) : (
                            <>
                                <Link href="/">الرئيسية</Link>
                                <Link href="/products">المنتجات</Link>
                            </>
                        )}
                    </nav>

                    <Link className="cart-link" href="/cart" aria-label={`الحقيبة، ${cart?.totalItems ?? 0} منتجات`}>
                        <ShoppingBag size={18} strokeWidth={1.6} />
                        <span>الحقيبة</span>
                        <b>{cart?.totalItems ?? '—'}</b>
                    </Link>
                </div>
                <HeaderSearch />
            </header>
        </>
    );
}
