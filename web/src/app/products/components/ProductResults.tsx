import type { RefObject } from 'react'
import type { Product } from '@/types/catalog'
import ProductCard from './ProductCard'

type RequestState = 'loading' | 'failed' | 'ready' | 'loading-more' | 'more-failed'

interface ProductResultsProps {
  error: string
  nextOffset: number | null
  products: Product[]
  requestState: RequestState
  sentinelRef: RefObject<HTMLDivElement | null>
  totalCount: number
  onLoadMore: () => void
  onRetry: () => void
}

export default function ProductResults({
  error,
  nextOffset,
  products,
  requestState,
  sentinelRef,
  totalCount,
  onLoadMore,
  onRetry,
}: ProductResultsProps) {
  return (
    <>
      <div className="results-heading" aria-live="polite">
        <h2>النتائج</h2>
        {requestState !== 'loading' && requestState !== 'failed' && <span>{totalCount.toLocaleString('ar-EG')} منتج</span>}
      </div>
      {requestState === 'loading' && <p className="state-message" role="status">جارٍ تحميل المنتجات…</p>}
      {requestState === 'failed' && (
        <div className="state-message error-message" role="alert">
          <p>{error}</p>
          <button type="button" className="text-button" onClick={onRetry}>إعادة المحاولة</button>
        </div>
      )}
      {requestState !== 'loading' && requestState !== 'failed' && products.length === 0 && (
        <p className="state-message">لم نعثر على منتجات تطابق اختياراتك. جرّب تغيير البحث أو مسح بعض الفلاتر.</p>
      )}
      {products.length > 0 && (
        <div className="product-grid">
          {products.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      )}
      {requestState === 'loading-more' && <p className="load-state" role="status">جارٍ تحميل المزيد من المنتجات…</p>}
      {requestState === 'more-failed' && (
        <div className="load-state error-message" role="alert">
          <p>{error}</p>
          <button type="button" className="text-button" onClick={onLoadMore}>إعادة المحاولة</button>
        </div>
      )}
      {nextOffset !== null && requestState === 'ready' && (
        <button type="button" className="load-more-button" onClick={onLoadMore}>تحميل المزيد</button>
      )}
      {requestState === 'ready' && nextOffset === null && products.length > 0 && (
        <p className="load-state" role="status">وصلت إلى نهاية النتائج.</p>
      )}
      <div className="load-sentinel" ref={sentinelRef} aria-hidden="true" />
    </>
  )
}
