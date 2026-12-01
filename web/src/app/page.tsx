'use client'

import { useEffect, useState } from 'react'
import { ApiError } from '@/services/api'
import FloatingContact from '@/components/FloatingContact'
import { getHomeCatalog } from './services/home'
import HomeCollectionBand from './components/HomeCollectionBand'
import HomeDetailsSection from './components/HomeDetailsSection'
import HomeFeatured from './components/HomeFeatured'
import HomeHero from './components/HomeHero'
import HomeProductSection from './components/HomeProductSection'

type LoadState = 'loading' | 'ready' | 'failed'

export default function Page() {
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [retryToken, setRetryToken] = useState(0)

  useEffect(() => {
    let active = true
    setLoadState('loading')
    setErrorMessage('')

    getHomeCatalog()
      .then(() => {
        if (!active) return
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

  return (
    <main className="home-page">
      <HomeHero />
      <HomeFeatured />
      <HomeCollectionBand />
      <HomeProductSection
        loadState={loadState}
        errorMessage={errorMessage}
        onRetry={() => setRetryToken((token) => token + 1)}
      />
      <HomeDetailsSection />
      <FloatingContact />
    </main>
  )
}
