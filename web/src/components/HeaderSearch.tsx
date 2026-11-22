'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'

export default function HeaderSearch() {
  const router = useRouter()
  const [query, setQuery] = useState('')

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const params = new URLSearchParams()
    const term = query.trim()
    if (term) params.set('q', term)
    const suffix = params.size ? `?${params.toString()}` : ''
    router.push(`/products${suffix}`)
  }

  return (
    <form className="header-search page-shell" role="search" aria-label="بحث المنتجات" onSubmit={submitSearch}>
      <label className="visually-hidden" htmlFor="header-product-search">ابحث عن المنتجات</label>
      <input
        id="header-product-search"
        name="q"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="ابحث عن منتج أو خامة"
      />
      <button type="submit" aria-label="بحث">
        <Search size={16} aria-hidden="true" />
      </button>
    </form>
  )
}
