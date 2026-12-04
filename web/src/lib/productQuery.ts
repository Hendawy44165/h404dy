/**
 * productQuery.ts
 *
 * Product-discovery URL state helpers. Parses and serializes filter/sort state
 * to and from URL query strings so listing pages are shareable and resilient
 * to malformed or duplicate parameters.
 */

/**
 * Supported product sort orders.
 */
export type ProductSort = 'price-asc' | 'price-desc'

/**
 * Normalized product filter/search state used by the listing UI and API.
 */
export interface ProductQueryState {
  q: string
  size: string[]
  colorName: string[]
  material: string
  inStock?: boolean
  minPrice?: number
  maxPrice?: number
  sort?: ProductSort
}

/**
 * Default empty filter state (no search, sizes, colors or material).
 */
export const EMPTY_PRODUCT_QUERY: ProductQueryState = {
  q: '',
  size: [],
  colorName: [],
  material: '',
}

/**
 * Parses a query string into normalized product filter state.
 *
 * Accepts a leading `?`, deduplicates repeatable size/color values, and ignores
 * malformed numeric ranges, unknown availability values and unsupported sorts.
 *
 * @param search - Raw query string, with or without a leading `?`.
 * @returns The normalized `ProductQueryState`.
 */
export function parseProductQuery(search: string): ProductQueryState {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const sort = params.get('sort')
  const inStock = params.get('inStock')

  return {
    q: params.get('q')?.trim() ?? '',
    size: uniqueValues(params.getAll('size')),
    colorName: uniqueValues(params.getAll('colorName')),
    material: params.get('material')?.trim() ?? '',
    ...(inStock === 'true' ? { inStock: true } : {}),
    ...(inStock === 'false' ? { inStock: false } : {}),
    ...numericParam(params.get('minPrice'), 'minPrice'),
    ...numericParam(params.get('maxPrice'), 'maxPrice'),
    ...(sort === 'price-asc' || sort === 'price-desc' ? { sort } : {}),
  }
}

/**
 * Serializes product filter state into a URL-safe query string.
 *
 * Trims text, drops empty/duplicate values, and includes optional range,
 * availability and sort parameters only when valid.
 *
 * @param query - The product query state to encode.
 * @returns A query string without the leading `?`.
 */
export function serializeProductQuery(query: ProductQueryState): string {
  const params = new URLSearchParams()
  const q = query.q.trim()
  const material = query.material.trim()
  if (q) params.set('q', q)
  uniqueValues(query.size).forEach((size) => params.append('size', size))
  uniqueValues(query.colorName).forEach((color) => params.append('colorName', color))
  if (material) params.set('material', material)
  if (query.inStock !== undefined) params.set('inStock', String(query.inStock))
  if (isValidPrice(query.minPrice)) params.set('minPrice', String(query.minPrice))
  if (isValidPrice(query.maxPrice)) params.set('maxPrice', String(query.maxPrice))
  if (query.sort) params.set('sort', query.sort)
  return params.toString()
}

/**
 * Trims, de-duplicates and removes empty values from a string list.
 *
 * @param values - Raw repeated query values.
 * @returns Unique non-empty trimmed values.
 */
function uniqueValues(values: string[]) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))]
}

/**
 * Parses an optional non-negative integer price bound.
 *
 * @param value - Raw query value, or null when absent.
 * @param key - Which bound (`minPrice` or `maxPrice`) to produce.
 * @returns An object containing the value, or an empty object when invalid.
 */
function numericParam(value: string | null, key: 'minPrice' | 'maxPrice') {
  if (value === null || !/^\d+$/.test(value)) return {}
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) ? { [key]: parsed } : {}
}

/**
 * Type guard for a valid non-negative safe-integer price.
 *
 * @param value - Candidate price value.
 * @returns True when the value is a safe integer and non-negative.
 */
function isValidPrice(value: number | undefined): value is number {
  return value !== undefined && Number.isSafeInteger(value) && value >= 0
}
