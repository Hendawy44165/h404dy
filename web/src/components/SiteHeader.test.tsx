import { fireEvent, render, screen, act } from '@testing-library/react'
import type { AnchorHTMLAttributes, ReactNode } from 'react'
import { Provider } from 'react-redux'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeStore } from '@/store/store'
import SiteHeader from './SiteHeader'

const { pathnameMock } = vi.hoisted(() => ({
  pathnameMock: vi.fn(() => '/'),
}))

vi.mock('next/navigation', () => ({
  usePathname: pathnameMock,
}))

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: { href: string; children: ReactNode } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'children'>) => (
    <a href={href} {...props}>{children}</a>
  ),
}))

vi.mock('./HeaderSearch', () => ({
  default: () => null,
}))

function renderHeader() {
  return render(
    <Provider store={makeStore()}>
      <SiteHeader />
    </Provider>,
  )
}

describe('SiteHeader home section tabs', () => {
  beforeEach(() => {
    pathnameMock.mockReturnValue('/')
    window.history.replaceState({}, '', '/')
  })

  afterEach(() => {
    window.history.replaceState({}, '', '/')
  })

  it('marks the first tab active by default and follows clicked tabs', () => {
    renderHeader()

    const categoriesTab = screen.getByRole('link', { name: 'التشكيلات والخامات' })
    const bundlesTab = screen.getByRole('link', { name: 'عروض وحزم الهوديز' })

    expect(categoriesTab).toHaveClass('is-active')
    expect(bundlesTab).not.toHaveClass('is-active')

    fireEvent.click(bundlesTab)
    expect(bundlesTab).toHaveClass('is-active')
    expect(categoriesTab).not.toHaveClass('is-active')

    fireEvent.click(categoriesTab)
    expect(categoriesTab).toHaveClass('is-active')
    expect(bundlesTab).not.toHaveClass('is-active')
  })

  it('synchronizes the active tab when the section hash changes through history', () => {
    renderHeader()
    const categoriesTab = screen.getByRole('link', { name: 'التشكيلات والخامات' })
    const bundlesTab = screen.getByRole('link', { name: 'عروض وحزم الهوديز' })

    act(() => {
      window.history.pushState({}, '', '/#bundles')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })

    expect(bundlesTab).toHaveClass('is-active')
    expect(categoriesTab).not.toHaveClass('is-active')
  })

  it('restores the selected tab when opening a section hash directly', () => {
    window.history.replaceState({}, '', '/#bundles')
    renderHeader()

    expect(screen.getByRole('link', { name: 'عروض وحزم الهوديز' })).toHaveClass('is-active')
    expect(screen.getByRole('link', { name: 'التشكيلات والخامات' })).not.toHaveClass('is-active')
  })
})
