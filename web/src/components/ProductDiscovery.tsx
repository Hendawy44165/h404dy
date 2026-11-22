'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { getProducts } from '@/services/catalog'
import { parseProductQuery, serializeProductQuery, type ProductQueryState } from '@/lib/productQuery'
import { PRODUCT_PAGE_SIZE } from '@/services/catalog'
import type { Product } from '@/types/catalog'

interface ProductDiscoveryProps {
  query: string
  onQueryChange: (query: string) => void
}

const sizes = ['S', 'M', 'L', 'XL', 'One size']
const colors = [
  ['Black', 'أسود'],
  ['Bone', 'عاجي'],
  ['Desert Sand', 'رملي صحراوي'],
  ['Olive', 'زيتي'],
  ['Washed Charcoal', 'فحمي مغسول'],
]

type RequestState = 'loading' | 'failed' | 'ready' | 'loading-more' | 'more-failed'

export default function ProductDiscovery({ query, onQueryChange }: ProductDiscoveryProps) {
  const activeFilters = useMemo(() => parseProductQuery(query), [query])
  const [draft, setDraft] = useState<ProductQueryState>(activeFilters)
  const [products, setProducts] = useState<Product[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [nextOffset, setNextOffset] = useState<number | null>(null)
  const [resultsQueryKey, setResultsQueryKey] = useState<string | null>(null)
  const [requestState, setRequestState] = useState<RequestState>('loading')
  const [error, setError] = useState('')
  const [retryToken, setRetryToken] = useState(0)
  const requestVersion = useRef(0)
  const inFlightKey = useRef<string | null>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const queryKey = serializeProductQuery(activeFilters)

  useEffect(() => {
    setDraft(activeFilters)
  }, [activeFilters])

  useEffect(() => {
    const version = ++requestVersion.current
    inFlightKey.current = null
    let active = true
    setProducts([])
    setTotalCount(0)
    setNextOffset(null)
    setResultsQueryKey(null)
    setError('')
    setRequestState('loading')

    getProducts(activeFilters, 0, PRODUCT_PAGE_SIZE)
      .then((page) => {
        if (!active || version !== requestVersion.current) return
        setProducts(deduplicate(page.items))
        setTotalCount(page.totalCount)
        setNextOffset(validNextOffset(page.nextOffset, 0))
        setResultsQueryKey(queryKey)
        setRequestState('ready')
      })
      .catch((reason: unknown) => {
        if (!active || version !== requestVersion.current) return
        setError(messageFor(reason))
        setRequestState('failed')
      })

    return () => {
      active = false
    }
  }, [activeFilters, queryKey, retryToken])

  const loadMore = useCallback(async () => {
    if (resultsQueryKey !== queryKey || nextOffset === null || (requestState !== 'ready' && requestState !== 'more-failed')) return
    const version = requestVersion.current
    const offset = nextOffset
    const requestKey = `${version}:${queryKey}:${offset}`
    if (inFlightKey.current === requestKey) return
    inFlightKey.current = requestKey
    setError('')
    setRequestState('loading-more')

    try {
      const page = await getProducts(activeFilters, offset, PRODUCT_PAGE_SIZE)
      if (version !== requestVersion.current) return
      setProducts((current) => appendUnique(current, page.items))
      setTotalCount(page.totalCount)
      setNextOffset(validNextOffset(page.nextOffset, offset))
      setRequestState('ready')
    } catch (reason) {
      if (version !== requestVersion.current) return
      setError(messageFor(reason))
      setRequestState('more-failed')
    } finally {
      if (inFlightKey.current === requestKey) inFlightKey.current = null
    }
  }, [activeFilters, nextOffset, queryKey, requestState, resultsQueryKey])

  useEffect(() => {
    if (resultsQueryKey !== queryKey || requestState !== 'ready' || nextOffset === null || !sentinelRef.current) return
    if (typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void loadMore()
    }, { rootMargin: '240px' })
    observer.observe(sentinelRef.current)
    return () => observer.disconnect()
  }, [loadMore, nextOffset, queryKey, requestState, resultsQueryKey])

  function submitFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onQueryChange(serializeProductQuery(draft))
  }

  function toggleValue(key: 'size' | 'colorName', value: string) {
    setDraft((current) => {
      const values = current[key]
      return {
        ...current,
        [key]: values.includes(value) ? values.filter((item) => item !== value) : [...values, value],
      }
    })
  }

  function updatePrice(key: 'minPrice' | 'maxPrice', value: string) {
    setDraft((current) => {
      if (!value) {
        const { [key]: _removed, ...rest } = current
        return rest
      }
      const parsed = Number(value)
      return Number.isSafeInteger(parsed) && parsed >= 0 ? { ...current, [key]: parsed } : current
    })
  }

  return (
    <main className="products-page page-shell">
      <div className="breadcrumbs"><Link href="/">الرئيسية</Link><span>/</span><span>المنتجات</span></div>
      <section className="collection-intro" aria-labelledby="products-heading">
        <p className="eyebrow">اكتشف المجموعة</p>
        <h1 id="products-heading">كل المنتجات</h1>
        <p>ابحث عن القطعة المناسبة وصفِّ النتائج حسب تفضيلاتك.</p>
      </section>

      <form className="discovery-filters" onSubmit={submitFilters} aria-label="تصفية المنتجات">
        <div className="filter-field filter-search">
          <label htmlFor="collection-search">بحث</label>
          <input
            id="collection-search"
            type="search"
            value={draft.q}
            onChange={(event) => setDraft({ ...draft, q: event.target.value })}
            placeholder="الاسم أو الوصف أو الخامة"
          />
        </div>
        <fieldset className="filter-field">
          <legend>المقاس</legend>
          <div className="filter-options">
            {sizes.map((size) => (
              <label key={size}>
                <input type="checkbox" checked={draft.size.includes(size)} onChange={() => toggleValue('size', size)} />
                <span>{size}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="filter-field">
          <legend>اللون</legend>
          <div className="filter-options">
            {colors.map(([name, label]) => (
              <label key={name}>
                <input type="checkbox" checked={draft.colorName.includes(name)} onChange={() => toggleValue('colorName', name)} />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="filter-field">
          <label htmlFor="material-filter">الخامة</label>
          <input
            id="material-filter"
            type="search"
            value={draft.material}
            onChange={(event) => setDraft({ ...draft, material: event.target.value })}
            placeholder="مثال: قطن"
          />
        </div>
        <div className="filter-field">
          <label htmlFor="availability-filter">التوفر</label>
          <select
            id="availability-filter"
            value={draft.inStock === undefined ? '' : String(draft.inStock)}
            onChange={(event) => setDraft({
              ...draft,
              inStock: event.target.value === '' ? undefined : event.target.value === 'true',
            })}
          >
            <option value="">كل المنتجات</option>
            <option value="true">متوفر</option>
            <option value="false">غير متوفر</option>
          </select>
        </div>
        <div className="filter-field price-range">
          <span className="filter-label">السعر (ج.م)</span>
          <div>
            <label className="visually-hidden" htmlFor="min-price">أقل سعر</label>
            <input id="min-price" type="number" min="0" inputMode="numeric" placeholder="من" value={draft.minPrice ?? ''} onChange={(event) => updatePrice('minPrice', event.target.value)} />
            <label className="visually-hidden" htmlFor="max-price">أعلى سعر</label>
            <input id="max-price" type="number" min="0" inputMode="numeric" placeholder="إلى" value={draft.maxPrice ?? ''} onChange={(event) => updatePrice('maxPrice', event.target.value)} />
          </div>
        </div>
        <div className="filter-field">
          <label htmlFor="price-sort">ترتيب السعر</label>
          <select
            id="price-sort"
            value={draft.sort ?? ''}
            onChange={(event) => setDraft({
              ...draft,
              sort: event.target.value === '' ? undefined : event.target.value as ProductQueryState['sort'],
            })}
          >
            <option value="">الترتيب الافتراضي</option>
            <option value="price-asc">السعر: من الأقل للأعلى</option>
            <option value="price-desc">السعر: من الأعلى للأقل</option>
          </select>
        </div>
        <div className="filter-actions">
          <button type="submit" className="filter-apply">تطبيق البحث</button>
          <button type="button" className="filter-clear" onClick={() => onQueryChange('')}>مسح الفلاتر</button>
        </div>
      </form>

      <div className="results-heading" aria-live="polite">
        <h2>النتائج</h2>
        {requestState !== 'loading' && requestState !== 'failed' && <span>{totalCount.toLocaleString('ar-EG')} منتج</span>}
      </div>

      {requestState === 'loading' && <p className="state-message" role="status">جارٍ تحميل المنتجات…</p>}
      {requestState === 'failed' && (
        <div className="state-message error-message" role="alert">
          <p>{error}</p>
          <button type="button" className="text-button" onClick={() => setRetryToken((token) => token + 1)}>إعادة المحاولة</button>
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
          <button type="button" className="text-button" onClick={() => void loadMore()}>إعادة المحاولة</button>
        </div>
      )}
      {nextOffset !== null && requestState === 'ready' && (
        <button type="button" className="load-more-button" onClick={() => void loadMore()}>تحميل المزيد</button>
      )}
      {requestState === 'ready' && nextOffset === null && products.length > 0 && (
        <p className="load-state" role="status">وصلت إلى نهاية النتائج.</p>
      )}
      <div className="load-sentinel" ref={sentinelRef} aria-hidden="true" />
    </main>
  )
}

function ProductCard({ product }: { product: Product }) {
  return (
    <article className="product-card">
      <Link className="product-image" href={`/products/${product.slug}`} aria-label={`عرض ${product.nameAr}`}>
        <img src={product.image} alt={product.imageAlt} loading="lazy" />
        {product.badge && <span className="product-badge">{product.badge}</span>}
      </Link>
      <div className="product-meta"><span>{product.category}</span><span>{product.details.weight}</span></div>
      <Link className="product-name" href={`/products/${product.slug}`}>{product.nameAr}</Link>
      <div className="product-bottom">
        <div className="price">
          <strong>{product.price.toLocaleString('ar-EG')} ج.م</strong>
          {product.originalPrice > product.price && <del>{product.originalPrice.toLocaleString('ar-EG')} ج.م</del>}
        </div>
        <div className="swatches" aria-label="الألوان المتاحة">
          {product.colors.map((color) => <span key={color.name} style={{ backgroundColor: color.hex }} title={color.nameAr} />)}
        </div>
      </div>
    </article>
  )
}

function deduplicate(items: Product[]) {
  return appendUnique([], items)
}

function appendUnique(current: Product[], incoming: Product[]) {
  const ids = new Set(current.map((product) => product.id))
  return [...current, ...incoming.filter((product) => !ids.has(product.id) && Boolean(ids.add(product.id)))]
}

function validNextOffset(nextOffset: number | null, currentOffset: number) {
  return nextOffset !== null && nextOffset > currentOffset ? nextOffset : null
}

function messageFor(reason: unknown) {
  return reason instanceof Error ? reason.message : 'تعذر تحميل المنتجات.'
}
