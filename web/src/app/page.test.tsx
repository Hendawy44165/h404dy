import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Page from './page'
import { getHomeCatalog } from './services/home'

vi.mock('./services/home', () => ({ getHomeCatalog: vi.fn() }))
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}))

afterEach(() => {
  vi.clearAllMocks()
})

describe('home page', () => {
  it('renders the home sections while the catalog loads', () => {
    vi.mocked(getHomeCatalog).mockReturnValue(new Promise(() => {}))

    render(<Page />)

    expect(screen.getByRole('heading', { name: /هوديز معمارية ثقيلة/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'عروض حصرية وحزم الهوديز' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'أطقم وتنسيقات كاملة' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'تشكيلات حسب التصميم والخامة' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'آراء مقتني قطع H404DY' })).toBeInTheDocument()
    expect(screen.getAllByRole('status').length).toBeGreaterThan(0)
  })

  it('shows a retryable error instead of making up product data', async () => {
    vi.mocked(getHomeCatalog).mockRejectedValue(new Error('network unavailable'))

    render(<Page />)

    const retry = await screen.findAllByRole('button', { name: 'إعادة المحاولة' })
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    fireEvent.click(retry[0])
    expect(getHomeCatalog).toHaveBeenCalledTimes(2)
  })

  it('filters products by category and switches active color swatch', async () => {
    vi.mocked(getHomeCatalog).mockResolvedValue({
      categories: [
        { name: 'Heavyweight basics', slug: 'heavyweight-basics' },
        { name: 'Utility wear', slug: 'utility-wear' },
      ],
      products: [
        {
          id: 'p1',
          slug: 'iconic-hoodie',
          nameEn: 'Iconic Hoodie',
          nameAr: 'هودي H404DY الأيقوني',
          descriptionAr: 'قطن مصري ممشط 450 جرام',
          price: 1750,
          originalPrice: 2000,
          colors: [
            { name: 'Black', nameAr: 'أسود فحمي', hex: '#1b1c1b', bg: 'black' },
            { name: 'Sand', nameAr: 'بيج صحراوي', hex: '#d6c7b2', bg: 'sand' },
          ],
          sizes: ['M', 'L'],
          category: 'Heavyweight basics',
          tags: [],
          featured: true,
          campaign: false,
          badge: 'Signature piece',
          image: '/images/black.webp',
          imageAlt: 'هودي أسود',
          gallery: ['/images/black.webp', '/images/sand.webp'],
          details: { fabric: 'cotton', care: [], fit: 'boxy', weight: '450 GSM' },
        },
        {
          id: 'p2',
          slug: 'cargo-pant',
          nameEn: 'Cargo Pant',
          nameAr: 'بنطال كارجو عملي',
          descriptionAr: 'تويل زيتي مضلع',
          price: 1650,
          originalPrice: 1800,
          colors: [{ name: 'Olive', nameAr: 'زيتي غابات', hex: '#3e4834', bg: 'olive' }],
          sizes: ['M'],
          category: 'Utility wear',
          tags: [],
          featured: false,
          campaign: false,
          image: '/images/olive.webp',
          imageAlt: 'بنطال زيتي',
          gallery: ['/images/olive.webp'],
          details: { fabric: 'twill', care: [], fit: 'relaxed', weight: '320 GSM' },
        },
      ],
    })

    render(<Page />)

    expect(await screen.findByText('هودي H404DY الأيقوني')).toBeInTheDocument()
    expect(screen.getByText('بنطال كارجو عملي')).toBeInTheDocument()

    // Switch color swatch on first product
    const sandSwatch = screen.getByRole('button', { name: 'بيج صحراوي' })
    fireEvent.click(sandSwatch)
    expect(sandSwatch).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('بيج صحراوي')).toBeInTheDocument()

    // Filter by category
    fireEvent.click(screen.getByRole('button', { name: 'ملابس عملية' }))
    expect(screen.queryByText('هودي H404DY الأيقوني')).not.toBeInTheDocument()
    expect(screen.getByText('بنطال كارجو عملي')).toBeInTheDocument()
  })
})
