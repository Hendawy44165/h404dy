import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CartPage from './page'
import { getCart, removeCartItem, setCartItemQuantity } from '@/services/cart'
import type { Cart } from '@/types/cart'

const harness = vi.hoisted(() => ({
  dispatch: vi.fn(),
  state: {
    cart: null as Cart | null,
    status: 'ready',
    error: null as string | null,
    mutationPending: false,
  },
}))

vi.mock('@/store/hooks', () => ({
  useAppDispatch: () => harness.dispatch,
  useAppSelector: () => harness.state,
}))
vi.mock('@/services/cart', () => ({
  getCart: vi.fn(),
  setCartItemQuantity: vi.fn(),
  removeCartItem: vi.fn(),
}))
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}))

function makeCart(): Cart {
  return {
    items: [
      {
        itemKey: 'line-1',
        product: {
          id: 'product-1',
          slug: 'boxy-hoodie-450',
          nameEn: 'Boxy Hoodie 450 GSM',
          nameAr: 'هودي أوفرسايز قطن مصري ثقيل 450GSM',
          image: '/assets/H404dy.jpg',
          imageAlt: 'هودي أوفرسايز أسود فحمي',
          price: 1850,
        },
        selectedColor: { name: 'Charcoal', nameAr: 'أسود فحمي', hex: '#242426', bg: 'black' },
        selectedSize: 'L',
        quantity: 2,
        unitPrice: 1850,
        lineTotal: 3700,
      },
      {
        itemKey: 'line-2',
        product: {
          id: 'product-2',
          slug: 'boxy-tee-300',
          nameEn: 'Boxy Heavyweight Tee',
          nameAr: 'تي شيرت بوكسي قطن ممشط 300GSM',
          image: '/assets/sand.jpg',
          imageAlt: 'تي شيرت بوكسي بيج رملي',
          price: 850,
        },
        selectedColor: { name: 'Sand', nameAr: 'بيج رملي', hex: '#D4BA9F', bg: 'sand' },
        selectedSize: 'M',
        quantity: 1,
        unitPrice: 850,
        lineTotal: 850,
      },
    ],
    totalItems: 3,
    subtotal: 4550,
  }
}

const cart = makeCart()

beforeEach(() => {
  harness.state = {
    cart,
    status: 'ready',
    error: null,
    mutationPending: false,
  }
  vi.mocked(getCart).mockResolvedValue(cart)
  vi.mocked(setCartItemQuantity).mockResolvedValue(cart)
  vi.mocked(removeCartItem).mockResolvedValue({ items: [], totalItems: 0, subtotal: 0 })
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('cart page', () => {
  it('renders real cart lines, totals, free shipping, and the checkout link', () => {
    const { container } = render(<CartPage />)

    expect(screen.getByRole('heading', { name: 'سلة المشتريات' })).toBeInTheDocument()
    expect(screen.getByText('(٣ قطع)')).toBeInTheDocument()

    expect(screen.getByText(cart.items[0].product.nameAr).closest('a')).toHaveAttribute(
      'href',
      '/products/boxy-hoodie-450',
    )
    expect(screen.getByText('اللون: أسود فحمي')).toBeInTheDocument()
    expect(screen.getByText('المقاس: L')).toBeInTheDocument()
    expect(screen.getByText(`${cart.items[0].lineTotal.toLocaleString('ar-EG')} ج.م`)).toBeInTheDocument()
    expect(screen.getAllByText(`${cart.subtotal.toLocaleString('ar-EG')} ج.م`).length).toBeGreaterThan(0)

    expect(screen.getAllByText('مجاناً بالكامل').length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: /إتمام الطلب وتحديد العنوان/ })).toHaveAttribute('href', '/checkout')
    expect(container.querySelectorAll('.cart-item-card')).toHaveLength(cart.items.length)
  })

  it('updates quantity and removes a line through the cart service', async () => {
    render(<CartPage />)

    fireEvent.click(screen.getAllByRole('button', { name: 'زيادة الكمية' })[0])
    await waitFor(() =>
      expect(setCartItemQuantity).toHaveBeenCalledWith(cart.items[0].itemKey, cart.items[0].quantity + 1),
    )

    fireEvent.click(screen.getByRole('button', { name: `حذف ${cart.items[0].product.nameAr}` }))
    await waitFor(() => expect(removeCartItem).toHaveBeenCalledWith(cart.items[0].itemKey))
  })

  it('disables quantity and remove controls while a mutation is pending', () => {
    harness.state = { ...harness.state, mutationPending: true }

    render(<CartPage />)

    screen.getAllByRole('button', { name: 'زيادة الكمية' }).forEach((button) => {
      expect(button).toBeDisabled()
    })
    screen.getAllByRole('button', { name: /^حذف/ }).forEach((button) => {
      expect(button).toBeDisabled()
    })
  })

  it('shows an empty state with a link back to the products page', () => {
    harness.state = {
      ...harness.state,
      cart: { items: [], totalItems: 0, subtotal: 0 },
    }

    render(<CartPage />)

    expect(screen.getByText('حقيبتك فارغة حالياً.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'تصفح المنتجات' })).toHaveAttribute('href', '/products')
  })

  it('shows a retryable load error', async () => {
    harness.state = { ...harness.state, cart: null, status: 'failed', error: 'تعذر الاتصال بالخادم.' }
    vi.mocked(getCart).mockResolvedValue(cart)

    render(<CartPage />)

    expect(screen.getByRole('heading', { name: 'تعذر تحميل الحقيبة' })).toBeInTheDocument()
    expect(screen.getByText('تعذر الاتصال بالخادم.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'إعادة المحاولة' }))
    await waitFor(() => expect(getCart).toHaveBeenCalledTimes(1))
  })
})
