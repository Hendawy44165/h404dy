'use client'

import { useEffect, useMemo, useState } from 'react'
import { ApiError } from '@/services/api'
import FloatingContact from '@/components/FloatingContact'
import { getHomeCatalog, type HomeCatalog } from './services/home'
import HomeCollectionBand from './components/HomeCollectionBand'
import HomeDetailsSection from './components/HomeDetailsSection'
import HomeFeatured from './components/HomeFeatured'
import HomeHero from './components/HomeHero'
import HomeProductSection from './components/HomeProductSection'

type LoadState = 'loading' | 'ready' | 'failed'

export default function Page() {
  const [catalog, setCatalog] = useState<HomeCatalog>({ categories: [], products: [] })
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [retryToken, setRetryToken] = useState(0)
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoadState('loading')
    setErrorMessage('')

    getHomeCatalog()
      .then((result) => {
        if (!active) return
        setCatalog(result)
        setLoadState('ready')
      })
      .catch((error: unknown) => {
        if (!active) return
        setErrorMessage(error instanceof ApiError && error.status === 501
          ? 'خدمة عرض المنتجات غير متاحة حالياً. حاول مرة أخرى لاحقاً.'
          : 'تعذر تحميل بيانات المتجر حالياً. تحقق من اتصالك وحاول مرة أخرى.')
        setLoadState('failed')
      })

    return () => {
      active = false
    }
  }, [retryToken])

  const visibleProducts = useMemo(
    () => selectedCategory
      ? catalog.products.filter((product) => product.category === selectedCategory)
      : catalog.products,
    [catalog.products, selectedCategory],
  )

  return (
    <main className="home-page">
      <HomeHero />
      <HomeFeatured />
      <HomeCollectionBand />
      <HomeProductSection
        categories={catalog.categories}
        loadState={loadState}
        products={visibleProducts}
        selectedCategory={selectedCategory}
        errorMessage={errorMessage}
        onCategoryChange={setSelectedCategory}
        onRetry={() => setRetryToken((token) => token + 1)}
      />
      <HomeDetailsSection />
      <FloatingContact />
    </main>
  )
}
