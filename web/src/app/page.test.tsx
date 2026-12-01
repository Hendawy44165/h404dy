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

  it('filters hoodies by category and switches active color swatch', async () => {
    vi.mocked(getHomeCatalog).mockResolvedValue({
      categories: [],
      products: [],
    })

    render(<Page />)

    expect(await screen.findByText('هودي H4O4DY الأيقوني')).toBeInTheDocument()
    expect(screen.getByText('هودي كاليجرافي الكثافة')).toBeInTheDocument()

    // Switch color swatch on first hoodie card
    const sandSwatch = screen.getByRole('button', { name: 'هودي H4O4DY الأيقوني - بيج صحراوي' })
    fireEvent.click(sandSwatch)
    expect(sandSwatch).toHaveAttribute('aria-pressed', 'true')

    // Filter by calligraphy category
    fireEvent.click(screen.getByRole('button', { name: 'هوديز كاليجرافي وتيبوغرافي' }))
    expect(screen.queryByText('هودي H4O4DY الأيقوني')).not.toBeInTheDocument()
    expect(screen.getByText('هودي كاليجرافي الكثافة')).toBeInTheDocument()
  })
})
