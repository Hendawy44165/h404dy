/**
 * Homepage route tests.
 * Verify the page stores catalog data from getHomeCatalog, passes it to the
 * product section, and exposes loading, failure, retry, and 501 states.
 */

import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import type { Product } from '@/types/catalog'
import { ApiError } from '@/services/api'
import Page from './page'
import { getHomeCatalog } from './services/home'

vi.mock('./services/home', () => ({ getHomeCatalog: vi.fn() }))
vi.mock('./components/HomeHero', () => ({ default: () => null }))
vi.mock('./components/HomeFeatured', () => ({ default: () => null }))
vi.mock('./components/HomeCollectionBand', () => ({ default: () => null }))
vi.mock('./components/HomeDetailsSection', () => ({ default: () => null }))
vi.mock('@/components/FloatingContact', () => ({ default: () => null }))
vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: unknown
    children: ReactNode
  }) => <a href={typeof href === 'string' ? href : '#'} {...props}>{children}</a>,
}))

/** Build a complete product fixture with deterministic API-shaped values. */
function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'page-product',
    slug: 'page-product',
    nameEn: 'Page product',
    nameAr: 'منتج الصفحة',
    descriptionAr: 'وصف منتج الصفحة',
    price: 1650,
    originalPrice: 1650,
    colors: [{ name: 'Green', nameAr: 'أخضر', hex: '#2f5d3a', bg: '', image: '/assets/green-hoodie.jpeg' }],
    sizes: ['S', 'M', 'L', 'XL'],
    category: 'فئة رئيسية',
    tags: ['hoodie'],
    featured: false,
    campaign: false,
    inStock: true,
    badge: 'إصدار محدود',
    image: '/assets/green-hoodie.jpeg',
    imageAlt: 'صورة منتج الصفحة',
    gallery: ['/assets/green-hoodie.jpeg'],
    details: {
      fabric: 'قطن مصري 100%',
      care: [],
      fit: 'قصة مريحة للشتاء',
      weight: 'قطن شتوي دافئ',
    },
    ...overrides,
  }
}

const catalog = {
  categories: [{ name: 'فئة رئيسية', slug: 'main' }],
  products: [makeProduct()],
}

describe('home page catalog loading', () => {
  beforeEach(() => {
    vi.mocked(getHomeCatalog).mockReset()
  })

  it('passes API categories and products into the product section', async () => {
    vi.mocked(getHomeCatalog).mockResolvedValue(catalog)

    render(<Page />)

    expect(screen.getByLabelText('جارٍ تحميل المنتجات')).toBeInTheDocument()
    expect(await screen.findByText('منتج الصفحة')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'فئة رئيسية' })).toBeInTheDocument()
    expect(screen.queryByLabelText('جارٍ تحميل المنتجات')).not.toBeInTheDocument()
  })

  it('shows a retryable error and loads the catalog after retry', async () => {
    vi.mocked(getHomeCatalog)
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(catalog)

    render(<Page />)

    expect(await screen.findByRole('alert')).toHaveTextContent('تعذر تحميل بيانات المتجر')
    fireEvent.click(screen.getByRole('button', { name: 'إعادة المحاولة' }))

    expect(await screen.findByText('منتج الصفحة')).toBeInTheDocument()
    expect(getHomeCatalog).toHaveBeenCalledTimes(2)
  })

  it('uses the specific message when the catalog endpoint is not implemented', async () => {
    vi.mocked(getHomeCatalog).mockRejectedValueOnce(new ApiError('not implemented', 501))

    render(<Page />)

    expect(await screen.findByRole('alert')).toHaveTextContent('خدمة عرض المنتجات غير متاحة حالياً')
  })
})
