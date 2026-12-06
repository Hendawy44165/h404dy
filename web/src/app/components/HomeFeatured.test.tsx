import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Cart } from '@/types/cart'
import HomeFeatured from './HomeFeatured'

const { addCartItemMock, dispatchMock, pushMock } = vi.hoisted(() => ({
  addCartItemMock: vi.fn(),
  dispatchMock: vi.fn(),
  pushMock: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}))

vi.mock('@/services/cart', () => ({
  addCartItem: addCartItemMock,
}))

vi.mock('@/store/hooks', () => ({
  useAppDispatch: () => dispatchMock,
}))

const cart: Cart = {
  items: [],
  totalItems: 0,
  subtotal: 0,
}

const offerComponents = [
  [
    { productId: 'h404dy-iconic-hoodie', colorName: 'Washed Charcoal', size: 'L', quantity: 1 },
    { productId: 'geometric-cube-hoodie', colorName: 'Desert Sand', size: 'L', quantity: 1 },
  ],
  [
    { productId: 'h404dy-iconic-hoodie', colorName: 'Washed Charcoal', size: 'L', quantity: 1 },
    { productId: 'isometric-grid-hoodie', colorName: 'Olive', size: 'L', quantity: 1 },
    { productId: 'dark-navy-typography-hoodie', colorName: 'Stone Navy', size: 'L', quantity: 1 },
  ],
  [
    { productId: 'geometric-cube-hoodie', colorName: 'Desert Sand', size: 'L', quantity: 1 },
    { productId: 'isometric-grid-hoodie', colorName: 'Olive', size: 'L', quantity: 1 },
  ],
]

function getOfferButton(index: number) {
  const ctaNames = [
    'اطلب الحزمة الآن',
    'اطلب باقة التريو بخصم 700 ج',
    'اطلب الحزمة الآن',
  ]
  const matchingButtons = screen.getAllByRole('button', { name: ctaNames[index] })
  return matchingButtons[index === 2 ? 1 : 0]
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

describe('HomeFeatured', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    addCartItemMock.mockResolvedValue(cart)
  })

  it.each(offerComponents.map((components, index) => [index, components] as const))(
    'adds every standalone product for offer %i and then navigates to checkout',
    async (offerIndex, components) => {
      render(<HomeFeatured />)

      fireEvent.click(getOfferButton(offerIndex))

      await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/checkout'))
      expect(addCartItemMock.mock.calls.map(([input]) => input)).toEqual(components)
    },
  )

  it('adds products sequentially and prevents another click while the bundle is pending', async () => {
    const firstAdd = deferred<Cart>()
    const secondAdd = deferred<Cart>()
    addCartItemMock.mockReturnValueOnce(firstAdd.promise).mockReturnValueOnce(secondAdd.promise)
    render(<HomeFeatured />)

    const button = getOfferButton(0)
    fireEvent.click(button)

    expect(addCartItemMock).toHaveBeenCalledTimes(1)
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(addCartItemMock).toHaveBeenCalledTimes(1)

    firstAdd.resolve(cart)
    await waitFor(() => expect(addCartItemMock).toHaveBeenCalledTimes(2))
    expect(pushMock).not.toHaveBeenCalled()

    secondAdd.resolve(cart)
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/checkout'))
  })

  it('stops after a failed component add, reports partial success, and does not navigate', async () => {
    addCartItemMock
      .mockResolvedValueOnce(cart)
      .mockRejectedValueOnce(new Error('المقاس غير متوفر'))
    render(<HomeFeatured />)

    fireEvent.click(screen.getByRole('button', { name: 'اطلب باقة التريو بخصم 700 ج' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('تمت إضافة 1 من 3 منتجات')
    expect(addCartItemMock).toHaveBeenCalledTimes(2)
    expect(pushMock).not.toHaveBeenCalled()
  })
})
