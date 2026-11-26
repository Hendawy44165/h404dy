'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { addCartItem } from '@/services/cart'
import { ApiError } from '@/services/api'
import { getProduct } from '@/services/catalog'
import { cartLoaded, cartMutationFailed, cartMutationStarted } from '@/store/features/cartSlice'
import { useAppDispatch } from '@/store/hooks'
import type { Product } from '@/types/catalog'
import ProductGallery from './ProductGallery'
import ProductPurchaseInfo from './ProductPurchaseInfo'

export default function ProductDetail({ slug }: { slug: string }) {
  const dispatch = useAppDispatch()
  const [product, setProduct] = useState<Product | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed' | 'not-found'>('loading')
  const [error, setError] = useState('')
  const [colorIndex, setColorIndex] = useState(0)
  const [size, setSize] = useState('')
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)

  useEffect(() => {
    let active = true
    setStatus('loading')
    getProduct(slug)
      .then((data) => {
        if (!active) return
        setProduct(data)
        setSize(data.recommendedSize && data.sizes.includes(data.recommendedSize) ? data.recommendedSize : (data.sizes[0] ?? ''))
        setStatus('ready')
      })
      .catch((reason: unknown) => {
        if (!active) return
        setError(reason instanceof Error ? reason.message : 'تعذر تحميل المنتج.')
        setStatus(reason instanceof ApiError && reason.status === 404 ? 'not-found' : 'failed')
      })
    return () => {
      active = false
    }
  }, [slug])

  async function addToCart() {
    const color = product?.colors[colorIndex]
    if (!product || !color || !size) return
    setAdding(true)
    dispatch(cartMutationStarted())
    try {
      dispatch(cartLoaded(await addCartItem({
        productId: product.id,
        colorName: color.name,
        size,
        quantity: 1,
      })))
      setAdded(true)
      window.setTimeout(() => setAdded(false), 1400)
    } catch (reason) {
      dispatch(cartMutationFailed(reason instanceof Error ? reason.message : 'تعذرت إضافة المنتج إلى الحقيبة.'))
      setError(reason instanceof Error ? reason.message : 'تعذرت إضافة المنتج إلى الحقيبة.')
    } finally {
      setAdding(false)
    }
  }

  if (status === 'loading') return <main className="page-shell state-message">جارٍ تحميل المنتج…</main>
  if (status === 'not-found') return <main className="page-shell state-message"><h1>المنتج غير موجود</h1><p>{error}</p><Link className="text-link" href="/">العودة إلى المنتجات</Link></main>
  if (status === 'failed' || !product) {
    return <main className="page-shell state-message error-message" role="alert"><p>{error}</p><button className="text-button" onClick={() => window.location.reload()}>إعادة المحاولة</button></main>
  }

  return (
    <main className="page-shell detail-page">
      <div className="breadcrumbs"><Link href="/">الرئيسية</Link><ChevronLeft size={14} /><span>{product.nameAr}</span></div>
      <div className="detail-grid">
        <ProductGallery product={product} />
        <ProductPurchaseInfo
          product={product}
          colorIndex={colorIndex}
          size={size}
          adding={adding}
          added={added}
          error={error}
          onColorChange={setColorIndex}
          onSizeChange={setSize}
          onAddToCart={() => void addToCart()}
        />
      </div>
    </main>
  )
}
