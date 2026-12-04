/**
 * Home page catalog service.
 * Fetches categories, then loads the first page of products for each category
 * in parallel and merges them into a de-duplicated catalog payload.
 */

import { apiRequest } from '@/services/api'
import type { Product } from '@/types/catalog'

/**
 * Minimal category descriptor used by the home page.
 */
export interface HomeCategory {
  name: string
  slug: string
}

/**
 * API response shape for the categories endpoint.
 */
interface HomeCategoryResponse {
  items: HomeCategory[]
}

/**
 * API response shape for a category products page that contains items.
 */
interface HomeProductsResponse {
  items: Product[]
  pageNumber: number
}

/**
 * API response shape when a category has no products.
 */
interface HomeEmptyProductsResponse {
  status: 'no_items_found'
  pageNumber: number
}

/**
 * Aggregated catalog data returned to the home page.
 */
export interface HomeCatalog {
  categories: HomeCategory[]
  products: Product[]
}

/**
 * Loads categories and the first page of products for every category.
 * Products are de-duplicated by id across category pages.
 *
 * @returns The category list and merged unique products.
 */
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
