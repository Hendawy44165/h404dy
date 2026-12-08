/**
 * catalog.ts (types)
 *
 * Product catalog type definitions shared by the catalog service, product
 * listing and product detail views: colors, measurements, products and pages.
 */

/**
 * A selectable product color with English/Arabic names and swatch styling.
 */
export interface ProductColor {
  name: string
  nameAr: string
  hex: string
  bg: string
  image?: string
}

/**
 * Garment measurements for a single size.
 */
export interface ProductMeasurementEntry {
  size: string
  chest: number
  waist: number
  length: number
  shoulder?: number
  sleeve?: number
}

/**
 * Supported garment fit profiles.
 */
export type FitProfile = 'oversized' | 'regular' | 'relaxed'

/**
 * Size/fit guidance attached to a product.
 */
export interface ProductMeasurementGuide {
  fitProfile: FitProfile
  note: string
  bodyMeasurements: Array<{ label: string; value: string }>
  garmentMeasurements: ProductMeasurementEntry[]
}

/**
 * Full product record used across listing and detail screens.
 */
export interface Product {
  id: string
  slug: string
  nameEn: string
  nameAr: string
  descriptionAr: string
  price: number
  originalPrice: number
  colors: ProductColor[]
  sizes: string[]
  category: string
  tags: string[]
  featured: boolean
  campaign: boolean
  inStock?: boolean
  badge?: string
  image: string
  imageAlt: string
  gallery: string[]
  fitProfile?: FitProfile
  recommendedSize?: string
  measurementGuide?: ProductMeasurementGuide | null
  inventoryByColor?: Record<string, Record<string, number>>
  details: {
    fabric: string
    care: string[]
    fit: string
    weight: string
  }
}

/**
 * A page of products with total count and cursor-style next offset.
 */
export interface ProductPage {
  items: Product[]
  totalCount: number
  nextOffset: number | null
}
