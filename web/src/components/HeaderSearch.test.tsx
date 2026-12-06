import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import HeaderSearch from './HeaderSearch'

const { push } = vi.hoisted(() => ({ push: vi.fn() }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}))

describe('HeaderSearch inline control', () => {
  beforeEach(() => {
    push.mockReset()
  })

  it('expands from the search button and submits the entered product query', () => {
    render(<HeaderSearch inline />)

    const openButton = screen.getByRole('button', { name: 'فتح البحث' })
    const input = screen.getByRole('searchbox', { name: 'ابحث عن المنتجات' })

    expect(input).toBeDisabled()
    fireEvent.click(openButton)

    expect(input).toBeEnabled()
    expect(input).toHaveFocus()
    expect(screen.getByRole('button', { name: 'بحث' })).toHaveAttribute('aria-expanded', 'true')

    fireEvent.change(input, { target: { value: 'hoodie' } })
    fireEvent.submit(input.closest('form')!)

    expect(push).toHaveBeenCalledWith('/products?q=hoodie')
  })

  it('closes on Escape and returns focus to the search button', () => {
    render(<HeaderSearch inline />)

    fireEvent.click(screen.getByRole('button', { name: 'فتح البحث' }))
    const input = screen.getByRole('searchbox', { name: 'ابحث عن المنتجات' })
    fireEvent.keyDown(input, { key: 'Escape' })

    expect(input).toBeDisabled()
    expect(screen.getByRole('button', { name: 'فتح البحث' })).toHaveFocus()
  })
})
