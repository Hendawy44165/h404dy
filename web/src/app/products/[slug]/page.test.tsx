import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ProductDetail from './components/ProductDetail'
import { getProduct } from '@/services/catalog'
import { addCartItem } from '@/services/cart'

const { dispatch } = vi.hoisted(() => ({
  dispatch: vi.fn(),
}))

vi.mock('@/store/hooks', () => ({
  useAppDispatch: () => dispatch,
}))
vi.mock('@/services/catalog', () => ({ getProduct: vi.fn() }))
vi.mock('@/services/cart', () => ({ addCartItem: vi.fn() }))
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}))

const mockProduct = {
  id: 'hoodie-1',
  slug: 'boxy-hoodie-450',
  nameEn: 'Boxy Hoodie 450 GSM',
  nameAr: 'هودي قطن مصري ثقيل 450 جرام — قصّة بوكسي معمارية',
  descriptionAr: 'قصة بوكسي مريحة من قطن مصري 100%',
  price: 1850,
  originalPrice: 2100,
  colors: [
    { name: 'Charcoal', nameAr: 'أسود فحمي', hex: '#242426', bg: 'black' },
    { name: 'Beige', nameAr: 'بيج صحراوي', hex: '#D4BA9F', bg: 'sand' },
    { name: 'Olive', nameAr: 'زيتي غابات', hex: '#3D4732', bg: 'olive' },
    { name: 'Slate', nameAr: 'كحلي حجري', hex: '#3B4C5A', bg: 'blue' },
  ],
  sizes: ['S', 'M', 'L', 'XL'],
  category: 'Heavyweight basics',
  tags: [],
  featured: true,
  campaign: false,
  inStock: true,
  image: '/assets/H404dy.jpg',
  imageAlt: 'هودي 450 جرام',
  gallery: ['/assets/H404dy.jpg', '/assets/sand.jpg', '/assets/oily.jpg', '/assets/blue.jpg'],
  recommendedSize: 'L',
  details: { fabric: '100% قطن مصري', care: [], fit: 'Boxy', weight: '450 GSM' },
}

afterEach(() => {
  vi.clearAllMocks()
})

describe('product details page', () => {
  it('renders gallery with /assets images, switches variants, calculates fit, and adds to bag', async () => {
    vi.mocked(getProduct).mockResolvedValue(mockProduct)
    vi.mocked(addCartItem).mockResolvedValue({
      items: [],
      totalItems: 2,
      subtotal: 3700,
    })

    render(<ProductDetail slug="boxy-hoodie-450" />)

    expect(await screen.findByRole('heading', { name: mockProduct.nameAr })).toBeInTheDocument()

    // Main stage uses /assets/H404dy.jpg initially
    const mainImg = screen.getByAltText(`${mockProduct.nameAr} - أسود فحمي`)
    expect(mainImg).toHaveAttribute('src', '/assets/H404dy.jpg')

    // Click beige thumbnail -> updates stage to /assets/sand.jpg
    fireEvent.click(screen.getByRole('button', { name: 'معاينة لون بيج صحراوي' }))
    expect(screen.getByAltText(`${mockProduct.nameAr} - بيج صحراوي`)).toHaveAttribute('src', '/assets/sand.jpg')

    // Size XL is disabled, M can be selected
    expect(screen.getByRole('button', { name: /XL - إكس لارج/ })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: /M - وسط/ }))

    // Fit calculator updates recommendation when weight changes
    const weightInput = screen.getByLabelText('الوزن (كجم):')
    fireEvent.change(weightInput, { target: { value: '58' } })
    expect(screen.getByTestId('calc-size-badge')).toHaveTextContent('مقاس S')

    // Open and close size guide drawer
    fireEvent.click(screen.getByRole('button', { name: 'دليل ومساعد المقاسات التفاعلي' }))
    expect(screen.getByRole('dialog', { name: 'دليل المقاسات الدقيق والمساعد الذكي' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'إغلاق دليل المقاسات' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    // Increment quantity to 2 and add to bag
    fireEvent.click(screen.getByRole('button', { name: 'زيادة الكمية' }))
    expect(screen.getByTestId('qty-counter')).toHaveTextContent('2')

    fireEvent.click(screen.getByRole('button', { name: /إضافة إلى حقيبة التسوق/ }))
    await waitFor(() => {
      expect(addCartItem).toHaveBeenCalledWith({
        productId: 'hoodie-1',
        colorName: 'Beige',
        size: 'M',
        quantity: 2,
      })
    })
    expect(dispatch).toHaveBeenCalled()
  })
})
