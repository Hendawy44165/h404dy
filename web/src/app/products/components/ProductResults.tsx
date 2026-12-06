/**
 * Catalog results component.
 * Renders the result count, loading skeletons, empty/error states, the product
 * grid, pagination controls, and the intersection-observer sentinel.
 */

import type { RefObject } from 'react';
import type { Product } from '@/types/catalog';
import ProductCard from './ProductCard';

/**
 * Lifecycle state for the product results request.
 * Covers initial load, initial failure, ready, paging, and paging failure.
 */
type RequestState = 'loading' | 'failed' | 'ready' | 'loading-more' | 'more-failed';

/**
 * Props for {@link ProductResults}.
 * Carries fetched products, paging state, and retry/load-more callbacks.
 */
interface ProductResultsProps {
    error: string;
    nextOffset: number | null;
    products: Product[];
    requestState: RequestState;
    sentinelRef: RefObject<HTMLDivElement | null>;
    totalCount: number;
    onLoadMore: () => void;
    onRetry: () => void;
}

/**
 * Renders the catalog results area for the current request state.
 * Shows skeletons while loading, alerts on failures, and a grid of
 * {@link ProductCard}s once data is available.
 *
 * @param props Products, request state, sentinel ref, and callbacks.
 * @param props.error Error message shown in failure states.
 * @param props.nextOffset Offset for the next page, or null when exhausted.
 * @param props.products Currently loaded products.
 * @param props.requestState Current request lifecycle state.
 * @param props.sentinelRef Ref attached to the infinite-scroll sentinel.
 * @param props.totalCount Total matching products reported by the API.
 * @param props.onLoadMore Requests the next page.
 * @param props.onRetry Retries the initial request.
 * @returns A fragment containing headings, states, grid, and pagination controls.
 */
export default function ProductResults({ error, nextOffset, products, requestState, sentinelRef, totalCount, onLoadMore, onRetry }: ProductResultsProps) {
    const showCount = requestState !== 'loading' && requestState !== 'failed';

    return (
        <>
            <div className="results-heading" aria-live="polite">
                <div>
                    {/* <span className="results-kicker">نتائج الكتالوج</span> */}
                    <h2>النتائج</h2>
                </div>
                {showCount && <span className="results-count">{totalCount.toLocaleString('ar-EG')} منتج</span>}
            </div>

            {requestState === 'loading' && (
                <>
                    <p className="visually-hidden" role="status">
                        جارٍ تحميل المنتجات…
                    </p>
                    <div className="products-skeleton-grid" aria-hidden="true">
                        {Array.from({ length: 8 }, (_, index) => (
                            <div className="products-skeleton-card" key={index} />
                        ))}
                    </div>
                </>
            )}

            {requestState === 'failed' && (
                <div className="products-state-card error-message" role="alert">
                    <h2>تعذر تحميل المنتجات</h2>
                    <p>{error}</p>
                    <button type="button" className="products-state-action" onClick={onRetry}>
                        إعادة المحاولة
                    </button>
                </div>
            )}

            {showCount && products.length === 0 && (
                <div className="products-state-card">
                    <h2>لا توجد نتائج مطابقة</h2>
                    <p>لم نعثر على منتجات تطابق اختياراتك. جرّب تغيير البحث أو مسح بعض الفلاتر.</p>
                </div>
            )}

            {products.length > 0 && (
                <div className="products-grid">
                    {products.map((product) => (
                        <ProductCard key={product.id} product={product} />
                    ))}
                </div>
            )}

            {requestState === 'loading-more' && (
                <p className="products-load-state" role="status">
                    جارٍ تحميل المزيد من المنتجات…
                </p>
            )}

            {requestState === 'more-failed' && (
                <div className="products-load-error error-message" role="alert">
                    <p>{error}</p>
                    <button type="button" className="products-state-action" onClick={onLoadMore}>
                        إعادة المحاولة
                    </button>
                </div>
            )}

            {nextOffset !== null && requestState === 'ready' && (
                <button type="button" className="products-load-more" onClick={onLoadMore}>
                    تحميل المزيد
                </button>
            )}

            {requestState === 'ready' && nextOffset === null && products.length > 0 && (
                <p className="products-end-note" role="status">
                    وصلت إلى نهاية النتائج.
                </p>
            )}

            <div className="load-sentinel" ref={sentinelRef} aria-hidden="true" />
        </>
    );
}
