import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SiteFooter from './SiteFooter'

const { pathnameMock } = vi.hoisted(() => ({
  pathnameMock: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  usePathname: () => pathnameMock(),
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

describe('site footer', () => {
  it('renders the home footer on the homepage with in-page anchors', () => {
    render(<SiteFooter />)

    expect(screen.getByRole('heading', { name: 'خدمة العملاء والضمان' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'روابط سريعة' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'عروض وحزم الهوديز' })).toHaveAttribute('href', '#bundles')
    expect(screen.getByRole('link', { name: 'التنسيقات الكاملة' })).toHaveAttribute('href', '#outfits')
  })

  it('renders the home footer on product details with root-prefixed quick links', () => {
    pathnameMock.mockReturnValue('/products/boxy-hoodie-450')

    render(<SiteFooter />)

    expect(screen.getByRole('heading', { name: 'روابط سريعة' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'طرق الدفع الآمنة' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'عروض وحزم الهوديز' })).toHaveAttribute('href', '/#bundles')
    expect(screen.getByRole('link', { name: 'التنسيقات الكاملة' })).toHaveAttribute('href', '/#outfits')
    expect(screen.getAllByRole('link', { name: 'هوديز 450GSM الثقيلة' })[0]).toHaveAttribute('href', '/#categories')
  })

  it.each(['/products', '/cart', '/checkout', '/auth', '/profile'])('renders the home footer on %s', (route) => {
    pathnameMock.mockReturnValue(route)

    render(<SiteFooter />)

    expect(screen.getByRole('heading', { name: 'روابط سريعة' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'طرق الدفع الآمنة' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'عروض وحزم الهوديز' })).toHaveAttribute('href', '/#bundles')
  })

  it('keeps the legacy footer on other routes', () => {
    pathnameMock.mockReturnValue('/orders')

    render(<SiteFooter />)

    expect(screen.getByText('ملابس مستوحاة من عالم الهندسة، صُنعت في القاهرة.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'روابط سريعة' })).not.toBeInTheDocument()
  })
})
