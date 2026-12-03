import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CheckoutPage from './page'
import { placeOrder } from '@/services/orders'
import type { Cart } from '@/types/cart'
import type { Order } from '@/types/order'

const harness = vi.hoisted(() => ({
  dispatch: vi.fn(),
  push: vi.fn(),
  state: {
    cart: {
      cart: null as Cart | null,
      status: 'ready',
      error: null as string | null,
    },
    auth: {
      user: null as { accountType: string } | null,
      status: 'ready',
      error: null as string | null,
    },
  },
}))

vi.mock('@/store/hooks', () => ({
  useAppDispatch: () => harness.dispatch,
  useAppSelector: (selector: (state: typeof harness.state) => unknown) => selector(harness.state),
}))
vi.mock('@/services/orders', () => ({ placeOrder: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: harness.push, replace: harness.push }),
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
    ],
    totalItems: 2,
    subtotal: 3700,
  }
}

const cart = makeCart()

function fillRequiredFields() {
  fireEvent.change(screen.getByLabelText(/الاسم ثلاثي أو بالكامل/), {
    target: { value: 'كريم السيد أحمد' },
  })
  fireEvent.change(screen.getByLabelText(/رقم الموبايل المصري للتأكيد/), {
    target: { value: '01012345678' },
  })
  fireEvent.change(screen.getByLabelText(/المحافظة/), { target: { value: 'القاهرة' } })
  fireEvent.change(screen.getByLabelText(/الحي \/ المنطقة أو المدينة/), {
    target: { value: 'التجمع الخامس' },
  })
  fireEvent.change(screen.getByLabelText(/اسم الشارع ورقم المبنى/), {
    target: { value: 'شارع التسعين، عمارة 42' },
  })
  fireEvent.change(screen.getByLabelText(/رقم الشقة والدور/), {
    target: { value: 'الدور 3 - شقة 12' },
  })
  fireEvent.change(screen.getByLabelText(/علامة مميزة قريبة/), {
    target: { value: 'بجوار ووتر واي' },
  })
  fireEvent.change(screen.getByLabelText(/ملاحظات خاصة بالمندوب والتوصيل/), {
    target: { value: 'اتصل قبل الوصول' },
  })
}

function submitOrder() {
  const form = screen.getByRole('button', { name: /تأكيد الطلب الآن/ }).closest('form')
  if (!form) throw new Error('checkout form not found')
  fireEvent.submit(form)
}

beforeEach(() => {
  harness.state = {
    cart: {
      cart,
      status: 'ready',
      error: null,
    },
    auth: {
      user: { accountType: 'registered' },
      status: 'ready',
      error: null,
    },
  }
  vi.stubGlobal('crypto', { randomUUID: () => 'request-key' })
  vi.mocked(placeOrder).mockResolvedValue({
    id: 'H4-TEST-ORDER',
    status: 'confirmed',
    paymentMethod: 'cod',
    paymentStatus: 'cod',
    delivery: {
      fullName: 'كريم السيد أحمد',
      phone: '+201012345678',
      governorate: 'القاهرة',
      address: 'التجمع الخامس',
      notes: '',
    },
    items: cart.items,
    subtotal: 3700,
    shipping: 0,
    total: 3700,
  } satisfies Order)
})

afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('checkout page', () => {
  it('renders real items, totals, and COD-only payment options', () => {
    const { container } = render(<CheckoutPage />)

    expect(screen.getByRole('heading', { name: 'إتمام الطلب وتفاصيل الشحن' })).toBeInTheDocument()
    expect(screen.getByText(cart.items[0].product.nameAr)).toBeInTheDocument()
    expect(screen.getAllByText(`${cart.subtotal.toLocaleString('ar-EG')} ج.م`).length).toBeGreaterThan(0)
    expect(screen.getByText('مجاناً بالكامل')).toBeInTheDocument()

    const paymentRadios = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[name="payment_choice"]'),
    )
    expect(paymentRadios).toHaveLength(4)
    expect(paymentRadios[0]).toBeChecked()
    expect(paymentRadios.slice(1).every((radio) => radio.disabled)).toBe(true)
    expect(screen.getByText('إنستاباي InstaPay')).toBeInTheDocument()
    expect(screen.getByText('تقسيط ڤاليو (valU)')).toBeInTheDocument()
  })

  it('submits COD with the combined address and a stable idempotency key', async () => {
    render(<CheckoutPage />)
    fillRequiredFields()
    submitOrder()

    await waitFor(() =>
      expect(placeOrder).toHaveBeenCalledWith(
        {
          delivery: {
            fullName: 'كريم السيد أحمد',
            phone: '+201012345678',
            governorate: 'القاهرة',
            address: 'التجمع الخامس - شارع التسعين، عمارة 42 - الدور 3 - شقة 12 - بجوار ووتر واي',
            notes: 'اتصل قبل الوصول',
          },
          paymentMethod: 'cod',
        },
        'request-key',
      ),
    )

    await waitFor(() => expect(harness.push).toHaveBeenCalledWith('/orders/H4-TEST-ORDER'))
    expect(harness.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'cart/cartLoaded' }),
    )
  })

  it('keeps the cart and shows the backend error when submission fails', async () => {
    vi.mocked(placeOrder).mockRejectedValue(new Error('الدفع الإلكتروني غير متاح حالياً'))

    render(<CheckoutPage />)
    fillRequiredFields()
    submitOrder()

    expect(await screen.findByText('الدفع الإلكتروني غير متاح حالياً')).toBeInTheDocument()
    expect(harness.push).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /تأكيد الطلب الآن/ })).toBeEnabled()
  })

  it('shows an empty state when the cart has no items', () => {
    harness.state.cart.cart = { items: [], totalItems: 0, subtotal: 0 }

    render(<CheckoutPage />)

    expect(screen.getByText('أكمل اختيارك أولاً، ثم عد لإتمام الطلب.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'تصفح المنتجات' })).toHaveAttribute('href', '/products')
  })

  it('redirects guests to the login page with a checkout return path', async () => {
    harness.state.auth.user = { accountType: 'guest' }

    render(<CheckoutPage />)

    await waitFor(() =>
      expect(harness.push).toHaveBeenCalledWith('/auth?next=/checkout'),
    )
    expect(screen.getByText('جارٍ تحويلك إلى تسجيل الدخول لإتمام الطلب…')).toBeInTheDocument()
  })
})
