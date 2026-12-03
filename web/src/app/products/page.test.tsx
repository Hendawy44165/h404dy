import { render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ProductsPage from './page'
import { getProducts } from '@/services/catalog'
import type { Product, ProductPage } from '@/types/catalog'

const harness = vi.hoisted(() => ({
  push: vi.fn(),
  searchParams: new URLSearchParams(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: harness.push }),
  useSearchParams: () => harness.searchParams,
}))
vi.mock('@/services/catalog', () => ({ getProducts: vi.fn(), PRODUCT_PAGE_SIZE: 8 }))
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}))

const getProductsMock = vi.mocked(getProducts)

beforeEach(() => {
  harness.searchParams = new URLSearchParams()
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('products listing page', () => {
  it('renders the storefront shell and real product cards', async () => {
    getProductsMock.mockResolvedValue(page([product], 1, null))

    render(<ProductsPage />)

    expect(await screen.findByRole('heading', { name: 'كل المنتجات' })).toBeInTheDocument()
    expect(screen.getByRole('form', { name: 'تصفية المنتجات' })).toBeInTheDocument()
    expect(screen.getByText(`${(1).toLocaleString('ar-EG')} منتج`)).toBeInTheDocument()

    const cardLink = screen.getByRole('link', { name: 'عرض هودي أوفرسايز' })
    expect(cardLink).toHaveAttribute('href', '/products/boxy-hoodie-450')

    const card = cardLink.closest('article')
    expect(card).not.toBeNull()
    expect(within(card as HTMLElement).getByText('هودي أوفرسايز')).toBeInTheDocument()
    expect(within(card as HTMLElement).getByText(`${product.price.toLocaleString('ar-EG')} ج.م`)).toBeInTheDocument()
    expect(within(card as HTMLElement).getByRole('link', { name: 'عرض التفاصيل' })).toHaveAttribute(
      'href',
      '/products/boxy-hoodie-450',
    )
  })

  it('shows the storefront empty state when no products match', async () => {
    getProductsMock.mockResolvedValue(page([], 0, null))

    render(<ProductsPage />)

    expect(await screen.findByText(/لم نعثر على منتجات تطابق اختياراتك/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'لا توجد نتائج مطابقة' })).toBeInTheDocument()
  })
})

function page(items: Product[], totalCount: number, nextOffset: number | null): ProductPage {
  return { items, totalCount, nextOffset }
}

const product: Product = {
  id: 'hoodie-1',
  slug: 'boxy-hoodie-450',
  nameEn: 'Boxy Hoodie 450',
  nameAr: 'هودي أوفرسايز',
  descriptionAr: 'قطن مصري ثقيل 450 جرام بقصة واسعة.',
  price: 1850,
  originalPrice: 2100,
  colors: [
    { name: 'Black', nameAr: 'أسود', hex: '#000000', bg: 'black' },
    { name: 'Sand', nameAr: 'رملي', hex: '#d6c7b2', bg: 'sand' },
  ],
  sizes: ['M', 'L'],
  category: 'Heavyweight basics',
  tags: [],
  featured: true,
  campaign: false,
  inStock: true,
  badge: '450 GSM',
  image: '/assets/H404dy.jpg',
  imageAlt: 'هودي أوفرسايز أسود',
  gallery: ['/assets/H404dy.jpg'],
  details: { fabric: 'cotton', care: [], fit: 'oversized', weight: '450 GSM' },
}
