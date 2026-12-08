'use client';

/**
 * Home product catalog section.
 * Renders the products and categories loaded from the storefront API, with
 * design-category filters and per-card color selection. No product data is
 * hard-coded here.
 */
import { useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { resolveColorImage } from '@/lib/hoodieColors';
import type { Product } from '@/types/catalog';
import type { HomeCategory } from '../services/home';

/** Props for the home product section, driven by the parent's catalog load state. */
interface HomeProductSectionProps {
    products: Product[];
    categories: HomeCategory[];
    loadState: 'loading' | 'ready' | 'failed';
    errorMessage: string;
    onRetry: () => void;
}

/**
 * Renders the filterable home product catalog.
 * @param products - Products returned by the API catalog.
 * @param categories - Categories returned by the API catalog.
 * @param loadState - Current catalog load status controlling which UI state is shown.
 * @param errorMessage - Localized message displayed when loading failed.
 * @param onRetry - Callback invoked by the retry button to re-attempt loading.
 * @returns The product section with filter tabs and state-aware content.
 */
export default function HomeProductSection({ products, categories, loadState, errorMessage, onRetry }: HomeProductSectionProps) {
    const [activeFilter, setActiveFilter] = useState('all');

    const filterTabs = [{ key: 'all', label: 'الكل' }, ...categories.map((category) => ({ key: category.name, label: category.name }))];
    const visibleItems = activeFilter === 'all' ? products : products.filter((item) => item.category === activeFilter);

    return (
        <section className="home-section" id="categories">
            <div className="home-section-header home-catalog-header">
                <div>
                    <h2>تشكيلة الهوديز الشتوية</h2>
                </div>

                <div className="home-category-bar" aria-label="تصنيف المنتجات">
                    {filterTabs.map((tab) => (
                        <button key={tab.key} type="button" className={activeFilter === tab.key ? 'is-selected' : ''} aria-pressed={activeFilter === tab.key} onClick={() => setActiveFilter(tab.key)}>
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {loadState === 'loading' && <ProductSkeleton count={8} />}
            {loadState === 'failed' && <LoadError message={errorMessage} onRetry={onRetry} />}
            {loadState === 'ready' && products.length === 0 && (
                <p className="home-empty-state" role="status">
                    لا توجد منتجات متاحة في الكتالوج حالياً.
                </p>
            )}
            {loadState === 'ready' && products.length > 0 && (
                <>
                    <div className="home-product-grid">
                        {visibleItems.map((item) => (
                            <HoodieCard key={item.id} product={item} />
                        ))}
                    </div>
                    <p className="home-catalog-end">وصلت إلى نهاية التشكيلة المتاحة حالياً.</p>
                </>
            )}
        </section>
    );
}

/**
 * Renders placeholder skeleton cards while the catalog loads.
 * @param count - Number of skeleton cards to render.
 * @returns A status-announced grid of skeleton placeholders.
 */
function ProductSkeleton({ count }: { count: number }) {
    return (
        <div className="home-product-grid home-skeleton-grid" aria-label="جارٍ تحميل المنتجات" role="status">
            {Array.from({ length: count }, (_, index) => (
                <div className="home-skeleton-card" key={index} />
            ))}
        </div>
    );
}

/**
 * Renders the catalog load-error message with a retry action.
 * @param message - Localized error text to display.
 * @param onRetry - Callback invoked when the user requests a retry.
 * @returns The alert container with a retry button.
 */
function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
    return (
        <div className="home-load-error" role="alert">
            <p>{message}</p>
            <button type="button" onClick={onRetry}>
                إعادة المحاولة
            </button>
        </div>
    );
}

/**
 * Renders a single product card from API data.
 * Color swatches switch both the selected color label and the displayed hoodie image.
 * @param product - Product record returned by the catalog API.
 * @returns The catalog card with image, badge, swatches, price, and detail link.
 */
function HoodieCard({ product }: { product: Product }) {
    const [selectedColorIndex, setSelectedColorIndex] = useState(0);
    const activeColor = product.colors[selectedColorIndex] ?? product.colors[0];
    const activeImage = resolveColorImage(activeColor, product.image);
    const activeAlt = activeColor ? `${product.nameAr} - ${activeColor.nameAr}` : product.imageAlt;
    const productHref = `/products/${product.slug}`;

    return (
        <article className="home-product-card">
            <div>
                <Link className="home-product-image" href={productHref} aria-label={`عرض ${product.nameAr}`}>
                    <img src={activeImage} alt={activeAlt} loading="lazy" />
                    {product.badge && <span className="home-card-badge-right">{product.badge}</span>}
                    {product.inStock === false && <span className="home-card-badge-left">غير متوفر</span>}
                </Link>

                {activeColor && (
                    <div className="home-swatch-row">
                        <span className="home-color-label">
                            اللون: <b>{activeColor.nameAr}</b>
                        </span>
                        <div className="home-swatches" aria-label="الألوان المتاحة">
                            {product.colors.map((color, index) => (
                                <button
                                    key={color.name}
                                    type="button"
                                    title={color.nameAr}
                                    aria-label={`${product.nameAr} - ${color.nameAr}`}
                                    aria-pressed={index === selectedColorIndex}
                                    className={`home-swatch-btn${index === selectedColorIndex ? ' is-active' : ''}`}
                                    style={{ backgroundColor: color.hex }}
                                    onClick={() => setSelectedColorIndex(index)}
                                />
                            ))}
                        </div>
                    </div>
                )}

                <Link className="home-product-name" href={productHref}>
                    {product.nameAr}
                </Link>
                <p className="home-product-description">{product.descriptionAr}</p>
            </div>

            <div className="home-product-footer">
                <span className="home-price">{product.price.toLocaleString('ar-EG')} ج.م</span>
                <Link className="home-add-button" href={productHref}>
                    <span>عرض المنتج</span>
                    <Plus size={15} aria-hidden="true" />
                </Link>
            </div>
        </article>
    );
}
