import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AuthPage from './page'
import { getCart } from '@/services/cart'
import { login, register } from '@/services/auth'

const harness = vi.hoisted(() => ({
  dispatch: vi.fn(),
  replace: vi.fn(),
  next: '',
  state: {
    auth: {
      user: { accountType: 'guest' } as { accountType: string } | null,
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
  useRouter: () => ({ replace: harness.replace, push: harness.replace }),
  useSearchParams: () => new URLSearchParams(harness.next ? { next: harness.next } : {}),
}))
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}))
vi.mock('@/services/cart', () => ({ getCart: vi.fn() }))
vi.mock('@/services/auth', () => ({
  login: vi.fn(),
  register: vi.fn(),
  toArabicAuthError: (error: unknown) =>
    error instanceof Error ? error.message : 'تعذر إكمال الطلب.',
}))

const guestUser = {
  id: 1,
  accountType: 'guest',
  role: 'customer',
  email: null,
  fullName: null,
  phone: null,
  createdAt: null,
}

const registeredUser = { ...guestUser, id: 2, accountType: 'registered', email: 'nour@example.com', fullName: 'نور' }

function submit(container: HTMLElement) {
  const form = container.querySelector('form')
  if (!form) throw new Error('auth form not found')
  fireEvent.submit(form)
}

beforeEach(() => {
  harness.next = ''
  harness.state = {
    auth: { user: guestUser, status: 'ready', error: null },
  }
  vi.mocked(getCart).mockResolvedValue({ items: [], totalItems: 0, subtotal: 0 })
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('auth page', () => {
  it('renders login fields and switches to the registration fields', () => {
    render(<AuthPage />)

    expect(screen.getByRole('heading', { name: 'ادخل عالمك المعماري' })).toBeInTheDocument()
    expect(screen.getByLabelText('البريد الإلكتروني')).toBeInTheDocument()
    expect(screen.queryByLabelText('الاسم بالكامل')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'إنشاء حساب' }))

    expect(screen.getByLabelText('الاسم بالكامل')).toBeInTheDocument()
    expect(screen.getByLabelText(/رقم الهاتف/)).toBeInTheDocument()
    expect(screen.getByLabelText('تأكيد كلمة المرور')).toBeInTheDocument()
  })

  it('validates the email before calling the login service', () => {
    const { container } = render(<AuthPage />)
    fireEvent.change(screen.getByLabelText('البريد الإلكتروني'), { target: { value: 'not-an-email' } })
    fireEvent.change(screen.getByLabelText('كلمة المرور'), { target: { value: 'Password123!' } })

    submit(container)

    expect(screen.getByRole('alert')).toHaveTextContent('أدخل بريداً إلكترونياً صحيحاً.')
    expect(login).not.toHaveBeenCalled()
  })

  it('logs in, stores the session, reloads the cart, and follows the safe return path', async () => {
    harness.next = '/checkout'
    vi.mocked(login).mockResolvedValue({ user: registeredUser, cart: null, message: 'ok' })

    const { container } = render(<AuthPage />)
    fireEvent.change(screen.getByLabelText('البريد الإلكتروني'), { target: { value: 'nour@example.com' } })
    fireEvent.change(screen.getByLabelText('كلمة المرور'), { target: { value: 'Password123!' } })

    submit(container)

    await waitFor(() =>
      expect(login).toHaveBeenCalledWith({ email: 'nour@example.com', password: 'Password123!' }),
    )
    await waitFor(() => expect(harness.replace).toHaveBeenCalledWith('/checkout'))
    expect(getCart).toHaveBeenCalled()
    expect(harness.dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'auth/authLoaded' }))
    expect(harness.dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'cart/cartLoaded' }))
  })

  it('rejects mismatched passwords during registration', () => {
    vi.mocked(register).mockResolvedValue({ user: registeredUser, cart: null, message: 'ok' })

    const { container } = render(<AuthPage />)
    fireEvent.click(screen.getByRole('tab', { name: 'إنشاء حساب' }))
    fireEvent.change(screen.getByLabelText('الاسم بالكامل'), { target: { value: 'نور أحمد' } })
    fireEvent.change(screen.getByLabelText('البريد الإلكتروني'), { target: { value: 'nour@example.com' } })
    fireEvent.change(screen.getByLabelText('كلمة المرور'), { target: { value: 'Password123!' } })
    fireEvent.change(screen.getByLabelText('تأكيد كلمة المرور'), { target: { value: 'Different123!' } })

    submit(container)

    expect(screen.getByRole('alert')).toHaveTextContent('كلمتا المرور غير متطابقتين.')
    expect(register).not.toHaveBeenCalled()
  })

  it('shows the backend error in Arabic when login fails', async () => {
    vi.mocked(login).mockRejectedValue(new Error('البريد الإلكتروني أو كلمة المرور غير صحيحة.'))

    const { container } = render(<AuthPage />)
    fireEvent.change(screen.getByLabelText('البريد الإلكتروني'), { target: { value: 'nour@example.com' } })
    fireEvent.change(screen.getByLabelText('كلمة المرور'), { target: { value: 'WrongPassword' } })

    submit(container)

    expect(await screen.findByText('البريد الإلكتروني أو كلمة المرور غير صحيحة.')).toBeInTheDocument()
    expect(harness.replace).not.toHaveBeenCalled()
  })

  it('redirects an already signed-in registered customer to their profile', async () => {
    harness.state.auth.user = registeredUser

    render(<AuthPage />)

    await waitFor(() => expect(harness.replace).toHaveBeenCalledWith('/profile'))
  })
})
