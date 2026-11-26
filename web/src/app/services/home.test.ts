import { afterEach, describe, expect, it, vi } from 'vitest'
import { getHomeCatalog } from './home'
import type { Product } from '@/types/catalog'
import { apiRequest } from '@/services/api'

vi.mock('@/services/api', () => ({ apiRequest: vi.fn() }))

afterEach(() => {
  vi.clearAllMocks()
})

describe('home catalog service', () => {
  it('fetches categories before requesting page one for each category and deduplicates products', async () => {
    let resolveCategories: ((value: { items: Array<{ name: string; slug: string }> }) => void) | undefined
    vi.mocked(apiRequest).mockImplementation((path) => {
      if (path === '/api/v1/fetch-categories') {
        return new Promise((resolve) => {
          resolveCategories = resolve
        })
      }
      if (path.includes('heavyweight-basics')) {
        return Promise.resolve({ items: [product], pageNumber: 1 })
      }
      return Promise.resolve({ items: [product, secondProduct], pageNumber: 1 })
    })

    const result = getHomeCatalog()

    expect(apiRequest).toHaveBeenCalledTimes(1)
    expect(apiRequest).toHaveBeenCalledWith('/api/v1/fetch-categories')
    resolveCategories?.({
      items: [
        { name: 'Heavyweight basics', slug: 'heavyweight-basics' },
        { name: 'Utility wear', slug: 'utility-wear' },
      ],
    })

    await expect(result).resolves.toEqual({
      categories: [
        { name: 'Heavyweight basics', slug: 'heavyweight-basics' },
        { name: 'Utility wear', slug: 'utility-wear' },
      ],
      products: [product, secondProduct],
    })
    expect(apiRequest).toHaveBeenCalledTimes(3)
    expect(apiRequest).toHaveBeenNthCalledWith(
      2,
      '/api/v1/fetch-products?category=heavyweight-basics&pageNumber=1',
    )
    expect(apiRequest).toHaveBeenNthCalledWith(
      3,
      '/api/v1/fetch-products?category=utility-wear&pageNumber=1',
    )
  })

  it('returns an empty product list for successful empty category pages', async () => {
    vi.mocked(apiRequest)
      .mockResolvedValueOnce({ items: [{ name: 'Accessories', slug: 'accessories' }] })
      .mockResolvedValueOnce({ status: 'no_items_found', pageNumber: 1 })

    await expect(getHomeCatalog()).resolves.toEqual({
      categories: [{ name: 'Accessories', slug: 'accessories' }],
      products: [],
    })
  })
})

const product: Product = {
  id: 'one',
  slug: 'one',
  nameEn: 'One',
  nameAr: 'الأول',
  descriptionAr: 'وصف',
  price: 100,
  originalPrice: 100,
  colors: [],
  sizes: [],
  category: 'Heavyweight basics',
  tags: [],
  featured: true,
  campaign: false,
  image: '/one.webp',
  imageAlt: 'منتج',
  gallery: [],
  details: { fabric: 'cotton', care: [], fit: 'relaxed', weight: '450 GSM' },
}

const secondProduct: Product = { ...product, id: 'two', slug: 'two' }
