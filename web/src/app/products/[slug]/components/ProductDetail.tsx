'use client';

/**
 * Product detail page container.
 * Loads a product by slug, owns selection/fit/cart state, and composes the
 * gallery, purchase panel, bundle offers, reviews, mobile CTA, and size drawer.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import { addCartItem } from '@/services/cart';
import { ApiError } from '@/services/api';
import { getProduct } from '@/services/catalog';
import { cartLoaded, cartMutationFailed, cartMutationStarted } from '@/store/features/cartSlice';
import { useAppDispatch } from '@/store/hooks';
import type { Product } from '@/types/catalog';
import { PDP_VARIANTS, type FitPreference } from './fitCalculator';
import ProductBundleSection from './ProductBundleSection';
import ProductGallery from './ProductGallery';
import ProductPurchaseInfo from './ProductPurchaseInfo';
import ProductReviewsSection from './ProductReviewsSection';
import SizeGuideDrawer from './SizeGuideDrawer';

/**
 * Coordinates the product detail experience for a given slug.
 * Fetches the product, initializes a valid size, tracks color/quantity/fit
 * inputs, handles add-to-cart dispatch, and renders loading/not-found/error states.
 *
 * @param props Component props.
 * @param props.slug Product slug used to fetch catalog data.
 * @returns The full product detail page.
 */
export default function ProductDetail({ slug }: { slug: string }) {
    const dispatch = useAppDispatch();
    const [product, setProduct] = useState<Product | null>(null);
    const [status, setStatus] = useState<'loading' | 'ready' | 'failed' | 'not-found'>('loading');
    const [error, setError] = useState('');
    const [colorIndex, setColorIndex] = useState(0);
    const [size, setSize] = useState('L');
    const [quantity, setQuantity] = useState(1);
    const [height, setHeight] = useState(180);
    const [weight, setWeight] = useState(78);
    const [fit, setFit] = useState<FitPreference>('boxy');
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [adding, setAdding] = useState(false);
    const [added, setAdded] = useState(false);

    useEffect(() => {
        let active = true;
        setStatus('loading');
        getProduct(slug)
            .then((data) => {
                if (!active) return;
                setProduct(data);
                const initialSize = data.recommendedSize && data.sizes.includes(data.recommendedSize) ? data.recommendedSize : data.sizes.includes('L') ? 'L' : (data.sizes[0] ?? 'L');
                setSize(initialSize);
                setStatus('ready');
            })
            .catch((reason: unknown) => {
                if (!active) return;
                setError(reason instanceof Error ? reason.message : 'تعذر تحميل المنتج.');
                setStatus(reason instanceof ApiError && reason.status === 404 ? 'not-found' : 'failed');
            });
        return () => {
            active = false;
        };
    }, [slug]);

    /**
     * Adds the selected color/size/quantity to the cart.
     * Dispatches cart mutation lifecycle actions and briefly shows a success state.
     */
    async function addToCart() {
        if (!product || !size) return;
        const color = product.colors[colorIndex] ?? product.colors[0];
        if (!color) return;

        setAdding(true);
        setError('');
        dispatch(cartMutationStarted());
        try {
            dispatch(
                cartLoaded(
                    await addCartItem({
                        productId: product.id,
                        colorName: color.name,
                        size,
                        quantity,
                    }),
                ),
            );
            setAdded(true);
            window.setTimeout(() => setAdded(false), 1800);
        } catch (reason) {
            const message = reason instanceof Error ? reason.message : 'تعذرت إضافة المنتج إلى الحقيبة.';
            dispatch(cartMutationFailed(message));
            setError(message);
        } finally {
            setAdding(false);
        }
    }

    /**
     * Adjusts quantity within the supported range of 1–10.
     *
     * @param delta Amount to add (positive) or subtract (negative).
     */
    function handleQuantityChange(delta: number) {
        setQuantity((prev) => Math.max(1, Math.min(10, prev + delta)));
    }

    if (status === 'loading') {
        return (
            <main className="pdp-page">
                <div className="page-shell state-message">جارٍ تحميل المنتج…</div>
            </main>
        );
    }
    if (status === 'not-found') {
        return (
            <main className="pdp-page">
                <div className="page-shell state-message">
                    <h1>المنتج غير موجود</h1>
                    <p>{error}</p>
                    <Link className="text-link" href="/products">
                        العودة إلى المنتجات
                    </Link>
                </div>
            </main>
        );
    }
    if (status === 'failed' || !product) {
        return (
            <main className="pdp-page">
                <div className="page-shell state-message error-message" role="alert">
                    <p>{error}</p>
                    <button className="text-button" onClick={() => window.location.reload()}>
                        إعادة المحاولة
                    </button>
                </div>
            </main>
        );
    }

    const activeVariant = PDP_VARIANTS[colorIndex] ?? PDP_VARIANTS[0];
    const unitPrice = product.price > 0 ? product.price : 1850;

    return (
        <main className="pdp-page">
            <div className="pdp-breadcrumb-bar">
                <div className="pdp-breadcrumb-inner">
                    <div className="pdp-breadcrumb-links">
                        <Link href="/">الرئيسية</Link>
                        <span className="pdp-breadcrumb-sep">/</span>
                        <Link href="/products">الهوديز والأساسيات الثقيلة</Link>
                        <span className="pdp-breadcrumb-sep">/</span>
                        <span className="pdp-breadcrumb-current">{product.nameAr}</span>
                    </div>
                    <div className="pdp-stock-indicator">
                        <span className="pdp-stock-dot" aria-hidden="true" />
                        <span>مخزون محدود — متبقي 12 قطعة فقط في مخزن القاهرة</span>
                    </div>
                </div>
            </div>

            <section className="pdp-workspace">
                <div className="pdp-grid">
                    <ProductGallery productName={product.nameAr} colorIndex={colorIndex} onSelectColor={setColorIndex} />
                    <ProductPurchaseInfo
                        product={product}
                        colorIndex={colorIndex}
                        size={size}
                        quantity={quantity}
                        height={height}
                        weight={weight}
                        fit={fit}
                        adding={adding}
                        added={added}
                        error={error}
                        onColorChange={setColorIndex}
                        onSizeChange={setSize}
                        onQuantityChange={handleQuantityChange}
                        onHeightChange={setHeight}
                        onWeightChange={setWeight}
                        onFitChange={setFit}
                        onOpenSizeDrawer={() => setDrawerOpen(true)}
                        onAddToCart={() => void addToCart()}
                    />
                </div>
            </section>

            {/* <ProductBundleSection activeImage={activeVariant.image} onSelectVariant={setColorIndex} onBundleAdd={() => void addToCart()} /> */}

            <ProductReviewsSection />

            {/* Mobile Fixed CTA Dock (<768px) */}
            <div className="pdp-mobile-dock">
                <div>
                    <p style={{ margin: 0, fontSize: '11px', color: 'var(--outline)' }}>
                        هودي 450 جرام (<span>{size}</span>)
                    </p>
                    <p style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--primary)' }}>{(unitPrice * quantity).toLocaleString('ar-EG')} ج.م</p>
                </div>
                <button type="button" className="pdp-add-btn" disabled={product.inStock === false || adding || !size} onClick={() => void addToCart()}>
                    <ShoppingBag size={17} aria-hidden="true" />
                    <span>إضافة للحقيبة</span>
                </button>
            </div>

            {/* Floating WhatsApp Button */}
            <a
                aria-label="تواصل معنا عبر واتساب"
                className="pdp-wa-float"
                href="https://wa.me/201000000000?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%D8%8C%20%D8%A3%D9%88%D8%AF%20%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1%20%D8%B9%D9%86%20%D9%87%D9%88%D8%AF%D9%8A%20H404DY%20450%20%D8%AC%D8%B1%D8%A7%D9%85"
                target="_blank"
                rel="noreferrer"
            >
                <svg width="22" height="22" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.299.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.2.662.591 1.221.774 1.394.86.174.086.275.072.376-.044.101-.116.433-.506.549-.68.116-.173.231-.144.39-.086s1.011.477 1.184.564.289.13.332.202c.043.073.043.419-.101.824zM12 2C6.477 2 2 6.477 2 12c0 1.891.524 3.662 1.435 5.184L2 22l4.957-1.399C8.423 21.492 10.153 22 12 22c5.523 0 10-4.477 10-10S17.523 2 12 2z" />
                </svg>
                <span>محادثة واتساب مباشرة</span>
            </a>

            <SizeGuideDrawer
                open={drawerOpen}
                height={height}
                weight={weight}
                fit={fit}
                onHeightChange={setHeight}
                onWeightChange={setWeight}
                onFitChange={setFit}
                onClose={() => setDrawerOpen(false)}
            />
        </main>
    );
}
