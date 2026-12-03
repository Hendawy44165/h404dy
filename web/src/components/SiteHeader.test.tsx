import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SiteHeader from './SiteHeader'

const { pathnameMock } = vi.hoisted(() => ({
  pathnameMock: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  usePathname: () => pathnameMock(),
  useRouter: () => ({ push: vi.fn() }),
}))
vi.mock('@/store/hooks', () => ({
  useAppSelector: () => ({ totalItems: 3 }),
}))
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}))

beforeEach(() => {
  pathnameMock.mockReturnValue('/')
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('site header', () => {
  it('renders the home chrome on the homepage with in-page anchors and active state', () => {
    render(<SiteHeader />)

    expect(screen.getByText(/شحن مجاني لكافة محافظات مصر/)).toBeInTheDocument()
    expect(screen.getAllByText('CAIRO').length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: 'التشكيلات والخامات' })).toHaveAttribute('href', '#categories')
    expect(screen.getByRole('link', { name: 'التشكيلات والخامات' })).toHaveClass('is-active')
    expect(screen.getByRole('link', { name: /سلة التسوق/ })).toHaveAttribute('href', '/cart')
  })

  it('renders the home chrome on product details with root-prefixed section links', () => {
    pathnameMock.mockReturnValue('/products/boxy-hoodie-450')

    render(<SiteHeader />)

    expect(screen.getByText(/شحن مجاني لكافة محافظات مصر/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'التشكيلات والخامات' })).toHaveAttribute('href', '/#categories')
    expect(screen.getByRole('link', { name: 'التشكيلات والخامات' })).not.toHaveClass('is-active')
    expect(screen.getByRole('link', { name: 'عروض وحزم الهوديز' })).toHaveAttribute('href', '/#bundles')
    expect(screen.getByRole('link', { name: 'تنسيقات كاملة' })).toHaveAttribute('href', '/#outfits')
    expect(screen.getByRole('link', { name: /سلة التسوق/ })).toHaveTextContent('(3)')
  })

  it.each(['/products', '/cart', '/checkout'])('renders the home chrome on %s', (route) => {
    pathnameMock.mockReturnValue(route)

    render(<SiteHeader />)

    expect(screen.getByText(/شحن مجاني لكافة محافظات مصر/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'التشكيلات والخامات' })).toHaveAttribute('href', '/#categories')
    expect(screen.getByRole('link', { name: /سلة التسوق/ })).toHaveAttribute('href', '/cart')
  })

  it('keeps the legacy chrome on other routes', () => {
    pathnameMock.mockReturnValue('/orders')

    render(<SiteHeader />)

    expect(screen.getByRole('link', { name: 'الرئيسية' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'المنتجات' })).toHaveAttribute('href', '/products')
    expect(screen.queryByText(/شحن مجاني لكافة محافظات مصر/)).not.toBeInTheDocument()
  })
})
