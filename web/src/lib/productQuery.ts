export type ProductSort = 'price-asc' | 'price-desc'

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

export const EMPTY_PRODUCT_QUERY: ProductQueryState = {
  q: '',
  size: [],
  colorName: [],
  material: '',
}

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

function uniqueValues(values: string[]) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))]
}

function numericParam(value: string | null, key: 'minPrice' | 'maxPrice') {
  if (value === null || !/^\d+$/.test(value)) return {}
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) ? { [key]: parsed } : {}
}

function isValidPrice(value: number | undefined): value is number {
  return value !== undefined && Number.isSafeInteger(value) && value >= 0
}
