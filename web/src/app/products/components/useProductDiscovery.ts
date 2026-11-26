'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { getProducts, PRODUCT_PAGE_SIZE } from '@/services/catalog'
import { parseProductQuery, serializeProductQuery, type ProductQueryState } from '@/lib/productQuery'
import type { Product } from '@/types/catalog'

type RequestState = 'loading' | 'failed' | 'ready' | 'loading-more' | 'more-failed'

export function useProductDiscovery(query: string, onQueryChange: (query: string) => void) {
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

  return {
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
    loadMore: () => void loadMore(),
    retry: () => setRetryToken((token) => token + 1),
  }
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
