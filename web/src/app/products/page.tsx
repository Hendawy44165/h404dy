'use client'

import { Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import ProductDiscovery from '@/components/ProductDiscovery'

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

  return <ProductDiscovery query={searchParams.toString()} onQueryChange={updateQuery} />
}
