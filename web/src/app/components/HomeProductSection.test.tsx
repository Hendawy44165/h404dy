/**
 * HomeProductSection tests.
 * Verify the homepage catalog renders API products and categories only, filters
 * by category, links to product details, and switches images on swatch
 * selection.
 */

import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import type { Product } from '@/types/catalog'
import HomeProductSection from './HomeProductSection'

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
    id: 'product-1',
    slug: 'product-1',
    nameEn: 'Product one',
    nameAr: 'منتج أول',
    descriptionAr: 'وصف المنتج الأول',
    price: 1750,
    originalPrice: 1750,
    colors: [
      { name: 'Black', nameAr: 'أسود', hex: '#1b1c1b', bg: '', image: '/assets/black-hoodie.jpeg' },
      { name: 'Green', nameAr: 'أخضر', hex: '#2f5d3a', bg: '', image: '/assets/green-hoodie.jpeg' },
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    category: 'فئة أولى',
    tags: ['hoodie'],
    featured: false,
    campaign: false,
    inStock: true,
    badge: 'الأكثر مبيعاً',
    image: '/assets/black-hoodie.jpeg',
    imageAlt: 'صورة المنتج الأول',
    gallery: ['/assets/black-hoodie.jpeg'],
    details: {
      fabric: 'قطن مصري 100%',
      care: [],
      fit: 'قصة مريحة للشتاء',
      weight: 'قطن شتوي دافئ',
    },
    ...overrides,
  }
}

const categories = [
  { name: 'فئة أولى', slug: 'first' },
  { name: 'فئة ثانية', slug: 'second' },
]

describe('HomeProductSection', () => {
  it('renders API products and category tabs without static mock data', () => {
    render(
      <HomeProductSection
        products={[makeProduct()]}
        categories={categories}
        loadState="ready"
        errorMessage=""
        onRetry={vi.fn()}
      />,
    )

    expect(screen.getByText('منتج أول')).toBeInTheDocument()
    expect(screen.getByText('وصف المنتج الأول')).toBeInTheDocument()
    expect(screen.getByText(`${(1750).toLocaleString('ar-EG')} ج.م`)).toBeInTheDocument()
    expect(screen.getByText('الأكثر مبيعاً')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'الكل' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'فئة أولى' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'فئة ثانية' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'منتج أول' })).toHaveAttribute('href', '/products/product-1')
  })

  it('filters real products by the selected API category', () => {
    render(
      <HomeProductSection
        products={[
          makeProduct(),
          makeProduct({ id: 'product-2', slug: 'product-2', nameAr: 'منتج ثانٍ', category: 'فئة ثانية' }),
        ]}
        categories={categories}
        loadState="ready"
        errorMessage=""
        onRetry={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'فئة ثانية' }))

    expect(screen.getByText('منتج ثانٍ')).toBeInTheDocument()
    expect(screen.queryByText('منتج أول')).not.toBeInTheDocument()
  })

  it('updates the selected color label and switches the product image', () => {
    render(
      <HomeProductSection
        products={[makeProduct()]}
        categories={categories}
        loadState="ready"
        errorMessage=""
        onRetry={vi.fn()}
      />,
    )

    const image = screen.getByAltText('منتج أول - أسود')
    expect(screen.getByText('أسود')).toBeInTheDocument()
    expect(image).toHaveAttribute('src', '/assets/black-hoodie.jpeg')

    fireEvent.click(screen.getByRole('button', { name: 'منتج أول - أخضر' }))

    expect(screen.getByText('أخضر')).toBeInTheDocument()
    expect(screen.getByAltText('منتج أول - أخضر')).toHaveAttribute('src', '/assets/green-hoodie.jpeg')
  })

  it('shows the real availability state and the empty catalog state', () => {
    const { rerender } = render(
      <HomeProductSection
        products={[makeProduct({ inStock: false })]}
        categories={categories}
        loadState="ready"
        errorMessage=""
        onRetry={vi.fn()}
      />,
    )

    expect(screen.getByText('غير متوفر')).toBeInTheDocument()

    rerender(
      <HomeProductSection
        products={[]}
        categories={categories}
        loadState="ready"
        errorMessage=""
        onRetry={vi.fn()}
      />,
    )

    expect(screen.getByRole('status')).toHaveTextContent('لا توجد منتجات متاحة في الكتالوج حالياً.')
  })
})
