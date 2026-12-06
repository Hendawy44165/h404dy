'use client';

/**
 * Products catalog route.
 * Renders the storefront listing page: hero header, filter panel, and paginated
 * results grid. Data fetching and filter state live in `useProductDiscovery`.
 */

import { Suspense } from 'react';
import Link from 'next/link';
import { ShieldCheck, Truck } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useProductDiscovery } from './components/useProductDiscovery';
import ProductFilters from './components/ProductFilters';
import ProductResults from './components/ProductResults';

/**
 * Page shell that suspends while the search-params-dependent route resolves.
 * Shows a loading card as the fallback around `ProductsRoute`.
 *
 * @returns The products page wrapped in a Suspense boundary.
 */
export default function ProductsPage() {
    return (
        <Suspense
            fallback={
                <main className="products-page">
                    <div className="products-container">
                        <div className="products-state-card" role="status">
                            جارٍ تحميل المنتجات…
                        </div>
                    </div>
                </main>
            }
        >
            <ProductsRoute />
        </Suspense>
    );
}

/**
 * Client-side catalog view bound to the URL query string.
 * Reads search params, wires up the discovery hook, and renders filters/results.
 * Pushes filter updates into the router without scrolling.
 *
 * @returns The hero, filter panel, and product results sections.
 */
function ProductsRoute() {
    const router = useRouter();
    const searchParams = useSearchParams();

    /**
     * Navigate to the catalog URL for a serialized query string.
     *
     * @param query Serialized filter query, or an empty string to clear filters.
     */
    function updateQuery(query: string) {
        router.push(`/products${query ? `?${query}` : ''}`, { scroll: false });
    }

    const { activeFilters, draft, setDraft, submitFilters, toggleValue, updatePrice, error, nextOffset, products, requestState, sentinelRef, totalCount, loadMore, retry } = useProductDiscovery(
        searchParams.toString(),
        updateQuery,
    );

    return (
        <main className="products-page">
            <div className="products-container">
                <section className="products-hero" aria-labelledby="products-heading">
                    <nav className="products-breadcrumb" aria-label="مسار التنقل">
                        <Link href="/">الرئيسية</Link>
                        <span aria-hidden="true">/</span>
                        <span className="is-current">المنتجات</span>
                    </nav>
                    <div className="products-hero-row">
                        <div>
                            {/* <span className="products-kicker">
                                <span className="products-kicker-dot" aria-hidden="true" />
                                كتالوج هوديز H404DY
                            </span> */}
                            <h1 id="products-heading">كل المنتجات</h1>
                            {/* <p className="products-hero-description">
                ابحث عن القطعة المناسبة وصفِّ النتائج حسب المقاس واللون والخامة والسعر.
              </p> */}
                        </div>
                        {/* <div className="products-hero-aside" aria-label="مزايا الشراء">
                            <span className="products-hero-chip">
                                <Truck size={15} aria-hidden="true" />
                                شحن مجاني لكل المحافظات
                            </span>
                            <span className="products-hero-chip">
                                <ShieldCheck size={15} aria-hidden="true" />
                                دفع عند الاستلام
                            </span>
                        </div> */}
                    </div>
                </section>

                <ProductFilters
                    activeFilters={activeFilters}
                    draft={draft}
                    onDraftChange={setDraft}
                    onSubmit={submitFilters}
                    onClear={() => updateQuery('')}
                    onToggle={toggleValue}
                    onPriceChange={updatePrice}
                />
                <ProductResults
                    error={error}
                    nextOffset={nextOffset}
                    products={products}
                    requestState={requestState}
                    sentinelRef={sentinelRef}
                    totalCount={totalCount}
                    onLoadMore={loadMore}
                    onRetry={retry}
                />
            </div>
        </main>
    );
}
