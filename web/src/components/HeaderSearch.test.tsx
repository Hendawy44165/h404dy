import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import HeaderSearch from './HeaderSearch'

const router = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))

afterEach(() => vi.clearAllMocks())

describe('shared header product search', () => {
  it('navigates to the collection with the submitted search term', () => {
    render(<HeaderSearch />)
    fireEvent.change(screen.getByRole('searchbox', { name: 'ابحث عن المنتجات' }), {
      target: { value: 'linen shirt' },
    })
    fireEvent.submit(screen.getByRole('search', { name: 'بحث المنتجات' }))

    expect(router.push).toHaveBeenCalledWith('/products?q=linen+shirt')
  })

  it('opens the collection without adding an empty search parameter', () => {
    render(<HeaderSearch />)
    fireEvent.submit(screen.getByRole('search', { name: 'بحث المنتجات' }))

    expect(router.push).toHaveBeenCalledWith('/products')
  })
})
