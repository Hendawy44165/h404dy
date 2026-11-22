import { apiRequest } from './api'
import { serializeProductQuery, type ProductQueryState } from '@/lib/productQuery'
import type { Product, ProductPage } from '@/types/catalog'

export const PRODUCT_PAGE_SIZE = 8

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

export function getProduct(slug: string) {
  return apiRequest<Product>(`/api/v1/products/${encodeURIComponent(slug)}`)
}
