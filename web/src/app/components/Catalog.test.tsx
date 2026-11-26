import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Catalog from './Catalog'
import { getProducts } from '@/services/catalog'

const { dispatch, selector } = vi.hoisted(() => ({
  dispatch: vi.fn(),
  selector: vi.fn(),
}))

vi.mock('@/store/hooks', () => ({
  useAppDispatch: () => dispatch,
  useAppSelector: (select: (state: unknown) => unknown) => selector(select),
}))
vi.mock('@/services/catalog', () => ({ getProducts: vi.fn() }))
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}))

afterEach(() => {
  vi.clearAllMocks()
})

describe('homepage catalog', () => {
  it('requires the customer to choose a variant on the product page before adding', async () => {
    selector.mockReturnValue({
      products: [product],
      status: 'succeeded',
      error: null,
    })
    vi.mocked(getProducts).mockResolvedValue({
      items: [product],
      totalCount: 1,
      nextOffset: null,
    })

    render(<Catalog />)

    const chooseVariantLink = await screen.findByRole('link', { name: 'اختر اللون والمقاس' })
    expect(chooseVariantLink).toHaveAttribute('href', '/products/test-hoodie')
    expect(screen.queryByRole('button', { name: 'أضف إلى الحقيبة' })).not.toBeInTheDocument()
    await waitFor(() => expect(getProducts).toHaveBeenCalled())
    expect(dispatch).toHaveBeenCalled()
  })
})

const product = {
  id: 'test-hoodie',
  slug: 'test-hoodie',
  nameEn: 'Test Hoodie',
  nameAr: 'هودي تجريبي',
  descriptionAr: 'وصف',
  price: 1800,
  originalPrice: 2000,
  colors: [{ name: 'Black', nameAr: 'أسود', hex: '#000000', bg: 'black' }],
  sizes: ['M'],
  category: 'Heavyweight basics',
  tags: [],
  featured: true,
  campaign: false,
  inStock: true,
  image: '/images/test.webp',
  imageAlt: 'هودي',
  gallery: ['/images/test.webp'],
  details: { fabric: 'cotton', care: [], fit: 'relaxed', weight: '450 GSM' },
}
