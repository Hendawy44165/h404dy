'use client'

/**
 * HeaderSearch
 *
 * Client-side product search form used in the site header. Keeps the query in
 * local state and navigates to `/products` with a `q` search parameter on
 * submit. Holds no server data and performs no fetching itself.
 */

import { useEffect, useRef, useState, type MouseEvent, type SubmitEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Search, X } from 'lucide-react'

/**
 * HeaderSearch component.
 *
 * @returns The header search form wired to the Next.js router.
 */
export default function HeaderSearch({ inline = false }: { inline?: boolean }) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const searchButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (expanded) inputRef.current?.focus()
  }, [expanded])

  /**
   * Handles form submission by trimming the query and navigating to the
   * product listing, appending `?q=...` only when a non-empty term exists.
   *
   * @param event - The form submit event to prevent default navigation.
   * @returns Nothing; triggers client-side navigation.
   */
  function submitSearch(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const params = new URLSearchParams()
    const term = query.trim()
    if (term) params.set('q', term)
    const suffix = params.size ? `?${params.toString()}` : ''
    router.push(`/products${suffix}`)
  }

  function handleSearchButtonClick(event: MouseEvent<HTMLButtonElement>) {
    if (inline && !expanded) {
      event.preventDefault()
      setExpanded(true)
    }
  }

  function closeInlineSearch() {
    setExpanded(false)
    searchButtonRef.current?.focus()
  }

  return (
    <form className={`header-search page-shell${inline ? ` header-search--inline${expanded ? ' is-expanded' : ''}` : ''}`} role="search" aria-label="بحث المنتجات" onSubmit={submitSearch}>
      <label className="visually-hidden" htmlFor="header-product-search">ابحث عن المنتجات</label>
      <input
        ref={inputRef}
        id="header-product-search"
        name="q"
        type="search"
        value={query}
        disabled={inline && !expanded}
        tabIndex={inline && !expanded ? -1 : undefined}
        onKeyDown={(event) => {
          if (inline && event.key === 'Escape') closeInlineSearch()
        }}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="ابحث عن منتج أو خامة"
      />
      {inline && expanded && (
        <button type="button" aria-label="إغلاق البحث" onClick={closeInlineSearch}>
          <X size={16} aria-hidden="true" />
        </button>
      )}
      <button ref={searchButtonRef} type="submit" aria-label={inline && !expanded ? 'فتح البحث' : 'بحث'} aria-expanded={inline ? expanded : undefined} onClick={handleSearchButtonClick}>
        <Search size={inline ? 20 : 16} aria-hidden="true" />
      </button>
    </form>
  )
}
