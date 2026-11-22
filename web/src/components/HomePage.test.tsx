import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import HomePage from './HomePage'
import { getHomeCatalog } from '@/services/home'

vi.mock('@/services/home', () => ({ getHomeCatalog: vi.fn() }))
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

    render(<HomePage />)

    expect(screen.getByRole('heading', { name: /هوديز معمارية ثقيلة/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'تشكيلات حسب التصميم والخامة' })).toBeInTheDocument()
    expect(screen.getAllByRole('status').length).toBeGreaterThan(0)
  })

  it('shows a retryable error instead of making up product data', async () => {
    vi.mocked(getHomeCatalog).mockRejectedValue(new Error('network unavailable'))

    render(<HomePage />)

    const retry = await screen.findAllByRole('button', { name: 'إعادة المحاولة' })
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    fireEvent.click(retry[0])
    expect(getHomeCatalog).toHaveBeenCalledTimes(2)
  })
})
