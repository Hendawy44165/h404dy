'use client'

import { Suspense } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useProductDiscovery } from './components/useProductDiscovery'
import ProductFilters from './components/ProductFilters'
import ProductResults from './components/ProductResults'

export default function ProductsPage() {
  return (
    <Suspense fallback={<main className="products-page page-shell"><p className="state-message" role="status">جارٍ تحميل المنتجات…</p></main>}>
      <ProductsRoute />
    </Suspense>
  )
}

function ProductsRoute() {
  const router = useRouter()
  const searchParams = useSearchParams()

  function updateQuery(query: string) {
    router.push(`/products${query ? `?${query}` : ''}`, { scroll: false })
  }

  const {
    draft,
    setDraft,
    submitFilters,
    toggleValue,
    updatePrice,
    error,
    nextOffset,
    products,
    requestState,
    sentinelRef,
    totalCount,
    loadMore,
    retry,
  } = useProductDiscovery(searchParams.toString(), updateQuery)

  return (
    <main className="products-page page-shell">
      <div className="breadcrumbs"><Link href="/">الرئيسية</Link><span>/</span><span>المنتجات</span></div>
      <section className="collection-intro" aria-labelledby="products-heading">
        <p className="eyebrow">اكتشف المجموعة</p>
        <h1 id="products-heading">كل المنتجات</h1>
        <p>ابحث عن القطعة المناسبة وصفِّ النتائج حسب تفضيلاتك.</p>
      </section>
      <ProductFilters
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
    </main>
  )
}
