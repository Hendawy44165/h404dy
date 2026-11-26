import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useProductDiscovery } from './useProductDiscovery'
import ProductFilters from './ProductFilters'
import ProductResults from './ProductResults'
import { getProducts } from '@/services/catalog'
import type { Product, ProductPage } from '@/types/catalog'

vi.mock('@/services/catalog', () => ({ getProducts: vi.fn(), PRODUCT_PAGE_SIZE: 8 }))
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}))

const getProductsMock = vi.mocked(getProducts)

afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('product discovery collection', () => {
  it('restores query and filter values from URL state', async () => {
    getProductsMock.mockResolvedValue(page([product('shirt')], 1, null))
    render(<ProductDiscoveryHarness query="q=linen&size=M&colorName=Bone&minPrice=700&sort=price-desc" onQueryChange={vi.fn()} />)

    expect(screen.getByLabelText('بحث')).toHaveValue('linen')
    expect(screen.getByLabelText('M')).toBeChecked()
    expect(screen.getByLabelText('عاجي')).toBeChecked()
    expect(screen.getByLabelText('أقل سعر')).toHaveValue(700)
    expect(screen.getByLabelText('ترتيب السعر')).toHaveValue('price-desc')
    await screen.findByText('قميص تجريبي')
    expect(getProductsMock).toHaveBeenCalledWith(expect.objectContaining({
      q: 'linen',
      size: ['M'],
      colorName: ['Bone'],
      minPrice: 700,
      sort: 'price-desc',
    }), 0, 8)
  })

  it('submits combined search, filters, availability, price, and sort as URL query state', async () => {
    getProductsMock.mockResolvedValue(page([], 0, null))
    const onQueryChange = vi.fn()
    render(<ProductDiscoveryHarness query="" onQueryChange={onQueryChange} />)

    fireEvent.change(screen.getByLabelText('بحث'), { target: { value: 'linen' } })
    fireEvent.click(screen.getByLabelText('M'))
    fireEvent.click(screen.getByLabelText('أسود'))
    fireEvent.change(screen.getByLabelText('الخامة'), { target: { value: 'cotton' } })
    fireEvent.change(screen.getByLabelText('التوفر'), { target: { value: 'true' } })
    fireEvent.change(screen.getByLabelText('أقل سعر'), { target: { value: '500' } })
    fireEvent.change(screen.getByLabelText('أعلى سعر'), { target: { value: '2500' } })
    fireEvent.change(screen.getByLabelText('ترتيب السعر'), { target: { value: 'price-asc' } })
    fireEvent.submit(screen.getByRole('form', { name: 'تصفية المنتجات' }))

    await waitFor(() => expect(onQueryChange).toHaveBeenCalledWith(
      'q=linen&size=M&colorName=Black&material=cotton&inStock=true&minPrice=500&maxPrice=2500&sort=price-asc',
    ))
  })

  it('automatically appends later pages, removes duplicate IDs, and marks exhaustion', async () => {
    getProductsMock
      .mockResolvedValueOnce(page([product('shirt')], 2, 1))
      .mockResolvedValueOnce(page([product('shirt'), product('hoodie')], 2, null))
    vi.stubGlobal('IntersectionObserver', class {
      constructor(private readonly callback: IntersectionObserverCallback) {}
      observe(target: Element) {
        this.callback([{ isIntersecting: true, target } as IntersectionObserverEntry], this as unknown as IntersectionObserver)
      }
      disconnect() {}
      unobserve() {}
      takeRecords() { return [] }
    })

    render(<ProductDiscoveryHarness query="" onQueryChange={vi.fn()} />)

    expect(await screen.findByText('وصلت إلى نهاية النتائج.')).toBeInTheDocument()
    expect(getProductsMock).toHaveBeenNthCalledWith(2, expect.anything(), 1, 8)
    expect(screen.getAllByRole('link', { name: 'عرض قميص تجريبي' })).toHaveLength(1)
    expect(screen.getAllByRole('link', { name: 'عرض هودي تجريبي' })).toHaveLength(1)
  })

  it('shows an empty result explanation when the API returns no matches', async () => {
    getProductsMock.mockResolvedValue(page([], 0, null))
    render(<ProductDiscoveryHarness query="q=not-found" onQueryChange={vi.fn()} />)

    expect(await screen.findByText(/لم نعثر على منتجات تطابق اختياراتك/)).toBeInTheDocument()
  })

  it('surfaces request failures and retries against the products API', async () => {
    getProductsMock
      .mockRejectedValueOnce(new Error('تعذر الاتصال بالخدمة'))
      .mockResolvedValueOnce(page([product('shirt')], 1, null))
    render(<ProductDiscoveryHarness query="" onQueryChange={vi.fn()} />)

    const failure = await screen.findByRole('alert')
    expect(within(failure).getByText('تعذر الاتصال بالخدمة')).toBeInTheDocument()
    fireEvent.click(within(failure).getByRole('button', { name: 'إعادة المحاولة' }))

    expect(await screen.findByText('قميص تجريبي')).toBeInTheDocument()
    expect(getProductsMock).toHaveBeenCalledTimes(2)
  })

  function ProductDiscoveryHarness({ query, onQueryChange }: { query: string; onQueryChange: (query: string) => void }) {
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
    } = useProductDiscovery(query, onQueryChange)

    return (
      <main>
        <ProductFilters
          draft={draft}
          onDraftChange={setDraft}
          onSubmit={submitFilters}
          onClear={() => onQueryChange('')}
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
})

function page(items: Product[], totalCount: number, nextOffset: number | null): ProductPage {
  return { items, totalCount, nextOffset }
}

function product(id: string): Product {
  return {
    id,
    slug: id,
    nameEn: `${id} sample`,
    nameAr: id === 'shirt' ? 'قميص تجريبي' : 'هودي تجريبي',
    descriptionAr: 'وصف',
    price: 1000,
    originalPrice: 1200,
    colors: [{ name: 'Black', nameAr: 'أسود', hex: '#000000', bg: 'black' }],
    sizes: ['M'],
    category: 'Basics',
    tags: [],
    featured: false,
    campaign: false,
    inStock: true,
    image: '/shirt.webp',
    imageAlt: 'منتج تجريبي',
    gallery: ['/shirt.webp'],
    details: { fabric: 'cotton', care: [], fit: 'regular', weight: 'Medium' },
  }
}
