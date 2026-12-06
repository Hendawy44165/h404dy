'use client'

/**
 * Product discovery hook.
 * Synchronizes catalog filters with the URL query, fetches paginated products,
 * and manages paging/loading/error state plus infinite-scroll observation.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type SubmitEvent } from 'react'
import { getProducts, PRODUCT_PAGE_SIZE } from '@/services/catalog'
import { parseProductQuery, serializeProductQuery, type ProductQueryState } from '@/lib/productQuery'
import type { Product } from '@/types/catalog'

/**
 * Request lifecycle state for the discovery queries.
 * Distinguishes the first page load from incremental "load more" requests.
 */
type RequestState = 'loading' | 'failed' | 'ready' | 'loading-more' | 'more-failed'

/**
 * Manages catalog discovery state for the products page.
 * Parses the URL query into active filters, keeps an editable draft, fetches
 * the first page when filters change, appends further pages, and exposes an
 * intersection-observer ref for infinite scrolling.
 *
 * @param query Serialized filter query from the URL.
 * @param onQueryChange Callback invoked with a new serialized query on submit.
 * @returns Draft filters and handlers, results, request state, errors, paging info, and refs.
 */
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

  /**
   * Submits the draft filters by serializing them into the URL query.
   *
   * @param event Form submit event; default is prevented.
   */
  function submitFilters(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    onQueryChange(serializeProductQuery(draft))
  }

  /**
   * Adds or removes a value from a multi-select draft filter.
   *
   * @param key Filter key to update (`size` or `colorName`).
   * @param value Value to toggle.
   */
  function toggleValue(key: 'size' | 'colorName', value: string) {
    setDraft((current) => {
      const values = current[key]
      return {
        ...current,
        [key]: values.includes(value) ? values.filter((item) => item !== value) : [...values, value],
      }
    })
  }

  /**
   * Updates or clears a price bound in the draft filters.
   * Empty input removes the key; non-negative safe integers are stored.
   *
   * @param key Price key to update (`minPrice` or `maxPrice`).
   * @param value Raw input string.
   */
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
    activeFilters,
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

/**
 * Returns a de-duplicated copy of the given product list.
 *
 * @param items Products to normalize.
 * @returns Products with unique ids, preserving first-seen order.
 */
function deduplicate(items: Product[]) {
  return appendUnique([], items)
}

/**
 * Appends products whose ids are not already present in the current list.
 *
 * @param current Existing products.
 * @param incoming Products to add.
 * @returns A new array containing current plus non-duplicate incoming items.
 */
function appendUnique(current: Product[], incoming: Product[]) {
  const ids = new Set(current.map((product) => product.id))
  return [...current, ...incoming.filter((product) => !ids.has(product.id) && Boolean(ids.add(product.id)))]
}

/**
 * Validates the next page offset returned by the API.
 *
 * @param nextOffset Offset from the API, or null when exhausted.
 * @param currentOffset Offset of the page just loaded.
 * @returns The offset when it advances past the current page, otherwise null.
 */
function validNextOffset(nextOffset: number | null, currentOffset: number) {
  return nextOffset !== null && nextOffset > currentOffset ? nextOffset : null
}

/**
 * Converts an unknown thrown value into a user-facing error message.
 *
 * @param reason Caught error value.
 * @returns The error message, or a generic Arabic fallback.
 */
function messageFor(reason: unknown) {
  return reason instanceof Error ? reason.message : 'تعذر تحميل المنتجات.'
}
