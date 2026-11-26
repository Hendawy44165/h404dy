import { apiRequest } from '@/services/api'
import type { Product } from '@/types/catalog'

export interface HomeCategory {
  name: string
  slug: string
}

interface HomeCategoryResponse {
  items: HomeCategory[]
}

interface HomeProductsResponse {
  items: Product[]
  pageNumber: number
}

interface HomeEmptyProductsResponse {
  status: 'no_items_found'
  pageNumber: number
}

export interface HomeCatalog {
  categories: HomeCategory[]
  products: Product[]
}

export async function getHomeCatalog(): Promise<HomeCatalog> {
  const { items: categories } = await apiRequest<HomeCategoryResponse>('/api/v1/fetch-categories')
  const pages = await Promise.all(
    categories.map(({ slug }) =>
      apiRequest<HomeProductsResponse | HomeEmptyProductsResponse>(
        `/api/v1/fetch-products?${new URLSearchParams({ category: slug, pageNumber: '1' })}`,
      ),
    ),
  )

  const productsById = new Map<string, Product>()
  for (const page of pages) {
    if ('items' in page) {
      for (const product of page.items) productsById.set(product.id, product)
    }
  }

  return { categories, products: [...productsById.values()] }
}
