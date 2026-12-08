import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getOfferById } from '@/lib/offers'
import type { Cart } from '@/types/cart'
import OfferLanding from './OfferLanding'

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

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

describe('OfferLanding', () => {
  const trioOffer = getOfferById('trio-winter')!

  beforeEach(() => {
    vi.clearAllMocks()
    addCartItemMock.mockResolvedValue(cart)
  })

  it('renders real catalog hoodies and keeps both actions disabled until all sizes are selected', () => {
    render(<OfferLanding offer={trioOffer} />)

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(trioOffer.heroHeadline)
    expect(screen.getAllByText('هودي أسود').length).toBeGreaterThan(0)
    expect(screen.getAllByText('هودي أخضر').length).toBeGreaterThan(0)
    expect(screen.getAllByText('هودي أزرق').length).toBeGreaterThan(0)

    const checkoutBtn = screen.getByRole('button', { name: 'إضافة للسلة وإتمام الطلب' })
    const continueBtn = screen.getByRole('button', { name: 'إضافة للسلة ومتابعة التسوق' })
    expect(checkoutBtn).toBeDisabled()
    expect(continueBtn).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent('3 متبقية')

    const blackGroup = screen.getByRole('group', { name: 'مقاس هودي أسود' })
    fireEvent.click(blackGroup.querySelector('button:nth-child(2)')!) // M
    expect(screen.getByRole('status')).toHaveTextContent('2 متبقية')
    expect(checkoutBtn).toBeDisabled()
  })

  it('adds each hoodie with its selected size sequentially and navigates to /checkout', async () => {
    render(<OfferLanding offer={trioOffer} />)

    fireEvent.click(screen.getByRole('group', { name: 'مقاس هودي أسود' }).querySelector('button:nth-child(1)')!) // S
    fireEvent.click(screen.getByRole('group', { name: 'مقاس هودي أخضر' }).querySelector('button:nth-child(3)')!) // L
    fireEvent.click(screen.getByRole('group', { name: 'مقاس هودي أزرق' }).querySelector('button:nth-child(4)')!) // XL

    const checkoutBtn = screen.getByRole('button', { name: 'إضافة للسلة وإتمام الطلب' })
    expect(checkoutBtn).toBeEnabled()
    fireEvent.click(checkoutBtn)

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/checkout'))
    expect(addCartItemMock.mock.calls.map(([input]) => input)).toEqual([
      { productId: 'black-hoodie', colorName: 'Black', size: 'S', quantity: 1 },
      { productId: 'green-hoodie', colorName: 'Green', size: 'L', quantity: 1 },
      { productId: 'blue-hoodie', colorName: 'Blue', size: 'XL', quantity: 1 },
    ])
  })

  it('adds each hoodie and navigates to /products when continue shopping is clicked', async () => {
    const duoOffer = getOfferById('duo-basic')!
    render(<OfferLanding offer={duoOffer} />)

    fireEvent.click(screen.getByRole('group', { name: 'مقاس هودي أسود' }).querySelector('button:nth-child(2)')!) // M
    fireEvent.click(screen.getByRole('group', { name: 'مقاس هودي رمادي' }).querySelector('button:nth-child(3)')!) // L

    const continueBtn = screen.getByRole('button', { name: 'إضافة للسلة ومتابعة التسوق' })
    fireEvent.click(continueBtn)

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/products'))
    expect(addCartItemMock.mock.calls.map(([input]) => input)).toEqual([
      { productId: 'black-hoodie', colorName: 'Black', size: 'M', quantity: 1 },
      { productId: 'gray-hoodie', colorName: 'Gray', size: 'L', quantity: 1 },
    ])
  })

  it('prevents duplicate submissions while pending and reports partial failure', async () => {
    const firstAdd = deferred<Cart>()
    addCartItemMock.mockReturnValueOnce(firstAdd.promise).mockRejectedValueOnce(new Error('المقاس غير متوفر'))
    const duoOffer = getOfferById('duo-basic')!
    render(<OfferLanding offer={duoOffer} />)

    fireEvent.click(screen.getByRole('group', { name: 'مقاس هودي أسود' }).querySelector('button:nth-child(3)')!)
    fireEvent.click(screen.getByRole('group', { name: 'مقاس هودي رمادي' }).querySelector('button:nth-child(3)')!)

    const checkoutBtn = screen.getByRole('button', { name: 'إضافة للسلة وإتمام الطلب' })
    const continueBtn = screen.getByRole('button', { name: 'إضافة للسلة ومتابعة التسوق' })
    fireEvent.click(checkoutBtn)

    expect(checkoutBtn).toBeDisabled()
    expect(continueBtn).toBeDisabled()
    fireEvent.click(continueBtn)
    expect(addCartItemMock).toHaveBeenCalledTimes(1)

    firstAdd.resolve(cart)
    expect(await screen.findByRole('alert')).toHaveTextContent('تمت إضافة 1 من 2 منتجات')
    expect(pushMock).not.toHaveBeenCalled()
  })
})
