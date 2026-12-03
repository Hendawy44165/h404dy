import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ProfilePage from './page'
import { ApiError } from '@/services/api'
import { getMe, logout, resetToGuestSession } from '@/services/auth'
import { getCart } from '@/services/cart'
import type { UserProfileResponse } from '@/types/auth'

const harness = vi.hoisted(() => ({
  dispatch: vi.fn(),
  replace: vi.fn(),
  state: {
    auth: {
      user: { accountType: 'registered' } as { accountType: string } | null,
      status: 'ready',
      error: null as string | null,
    },
  },
}))

vi.mock('@/store/hooks', () => ({
  useAppDispatch: () => harness.dispatch,
  useAppSelector: (selector: (state: typeof harness.state) => unknown) => selector(harness.state),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: harness.replace }),
}))
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}))
vi.mock('@/services/cart', () => ({ getCart: vi.fn() }))
vi.mock('@/services/auth', () => ({
  getMe: vi.fn(),
  logout: vi.fn(),
  resetToGuestSession: vi.fn(),
  toArabicAuthError: (error: unknown) =>
    error instanceof Error ? error.message : 'تعذر إكمال الطلب.',
}))

const profile: UserProfileResponse = {
  user: {
    id: 7,
    accountType: 'registered',
    role: 'customer',
    email: 'nour@example.com',
    fullName: 'نور أحمد',
    phone: '+201012345678',
    createdAt: '2026-01-15T10:00:00Z',
  },
  cart: null,
  orders: [
    {
      id: 10,
      orderNumber: 'H4-ABC123',
      status: 'confirmed',
      paymentMethod: 'cod',
      totalAmount: 3700,
      customerName: 'نور أحمد',
      customerPhone: '+201012345678',
      shippingAddress: 'القاهرة',
      shippingCity: 'القاهرة',
      createdAt: '2026-02-01T12:00:00Z',
      items: [
        {
          variantId: 1,
          productName: 'Hoodie',
          sku: 'H4-1',
          size: 'L',
          colorName: 'Black',
          quantity: 2,
          unitPrice: 1850,
          subtotal: 3700,
        },
      ],
    },
  ],
}

beforeEach(() => {
  harness.state = {
    auth: { user: { accountType: 'registered' }, status: 'ready', error: null },
  }
  vi.mocked(getMe).mockResolvedValue(profile)
  vi.mocked(getCart).mockResolvedValue({ items: [], totalItems: 0, subtotal: 0 })
  vi.mocked(resetToGuestSession).mockResolvedValue({
    user: {
      id: 8,
      accountType: 'guest',
      role: 'customer',
      email: null,
      fullName: null,
      phone: null,
      createdAt: null,
    },
    cart: { id: 8, userId: 8, totalItems: 0, items: [] },
  })
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('profile page', () => {
  it('renders the customer details and real order history', async () => {
    render(<ProfilePage />)

    expect(await screen.findByRole('heading', { name: 'نور أحمد' })).toBeInTheDocument()
    expect(screen.getByText('nour@example.com')).toBeInTheDocument()
    expect(screen.getByText('+201012345678')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'طلباتي' })).toBeInTheDocument()
    expect(screen.getByText('H4-ABC123')).toBeInTheDocument()
    expect(screen.getByText(/٣٬٧٠٠/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /H4-ABC123/ })).toHaveAttribute(
      'href',
      '/orders/H4-ABC123',
    )
  })

  it('shows an empty-order state for a new customer', async () => {
    vi.mocked(getMe).mockResolvedValue({ ...profile, orders: [] })

    render(<ProfilePage />)

    expect(await screen.findByText('لا توجد طلبات بعد')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'تصفح المنتجات' })).toHaveAttribute('href', '/products')
  })

  it('redirects guests to the login page', async () => {
    harness.state.auth.user = { accountType: 'guest' }

    render(<ProfilePage />)

    await waitFor(() => expect(harness.replace).toHaveBeenCalledWith('/auth?next=/profile'))
    expect(getMe).not.toHaveBeenCalled()
  })

  it('redirects to login when the session expires', async () => {
    vi.mocked(getMe).mockRejectedValue(new ApiError('Authentication required', 401))

    render(<ProfilePage />)

    await waitFor(() => expect(harness.replace).toHaveBeenCalledWith('/auth?next=/profile'))
  })

  it('logs out, starts a fresh guest session, and reloads the cart', async () => {
    vi.mocked(logout).mockResolvedValue(undefined)

    render(<ProfilePage />)
    await screen.findByRole('heading', { name: 'نور أحمد' })
    fireEvent.click(screen.getByRole('button', { name: 'تسجيل الخروج' }))

    await waitFor(() => expect(logout).toHaveBeenCalled())
    await waitFor(() => expect(resetToGuestSession).toHaveBeenCalled())
    expect(getCart).toHaveBeenCalled()
    expect(harness.dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'auth/authLoaded' }))
    expect(harness.dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'cart/cartLoaded' }))
    expect(harness.replace).toHaveBeenCalledWith('/')
  })
})
