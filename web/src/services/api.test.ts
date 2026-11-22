import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiRequest } from './api'
import { addCartItem, removeCartItem, setCartItemQuantity } from './cart'
import { getProducts } from './catalog'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('API boundary', () => {
  it('surfaces backend errors instead of returning success-shaped fallback data', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail: 'المقاس غير متوفر' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      }),
    ))

    await expect(apiRequest('/api/v1/products')).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
      message: 'المقاس غير متوفر',
    })
  })

  it('uses the contract routes and request bodies for cart mutations', async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify({ items: [], totalItems: 0, subtotal: 0 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })),
    )
    vi.stubGlobal('fetch', fetchMock)

    await addCartItem({ productId: 'series-04-hoodie', colorName: 'Washed Charcoal', size: 'M', quantity: 1 })
    await setCartItemQuantity('opaque/key', 2)
    await removeCartItem('opaque/key')

    expect(fetchMock.mock.calls.map(([url, init]) => [url, init?.method])).toEqual([
      ['/api/v1/cart/items', 'POST'],
      ['/api/v1/cart/items/opaque%2Fkey', 'PATCH'],
      ['/api/v1/cart/items/opaque%2Fkey', 'DELETE'],
    ])
    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual({
      productId: 'series-04-hoodie',
      colorName: 'Washed Charcoal',
      size: 'M',
      quantity: 1,
    })
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string)).toEqual({ quantity: 2 })
  })

  it('loads the first catalog page using the ProductPage envelope', async () => {
    const response = {
      items: [],
      totalCount: 0,
      nextOffset: null,
    }
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(response), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getProducts()).resolves.toEqual(response)
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/products?limit=8&offset=0', expect.objectContaining({
      credentials: 'same-origin',
      cache: 'no-store',
    }))
  })
})
