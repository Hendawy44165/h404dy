/**
 * catalog.ts
 *
 * Product catalog service. Wraps the `/api/v1/products` endpoints for paged
 * listings and single-product detail, translating filter state into query
 * parameters and applying the default page size.
 */

import { apiRequest } from './api'
import { serializeProductQuery, type ProductQueryState } from '@/lib/productQuery'
import type { Product, ProductPage } from '@/types/catalog'

/**
 * Default number of products requested per catalog page.
 */
export const PRODUCT_PAGE_SIZE = 8

/**
 * Fetches a page of products matching the given filters.
 *
 * @param filters - Product query state (search, size, color, material, etc.).
 * @param offset - Number of products to skip.
 * @param limit - Page size; defaults to `PRODUCT_PAGE_SIZE`.
 * @returns A promise resolving to a product page with items and total count.
 */
export function getProducts(
  filters: ProductQueryState = { q: '', size: [], colorName: [], material: '' },
  offset = 0,
  limit = PRODUCT_PAGE_SIZE,
) {
  const query = new URLSearchParams(serializeProductQuery(filters))
  query.set('limit', String(limit))
  query.set('offset', String(offset))
  return apiRequest<ProductPage>(`/api/v1/products?${query.toString()}`)
}

/**
 * Fetches a single product by slug.
 *
 * @param slug - URL-safe product identifier.
 * @returns A promise resolving to the product.
 */
export function getProduct(slug: string) {
  return apiRequest<Product>(`/api/v1/products/${encodeURIComponent(slug)}`)
}
