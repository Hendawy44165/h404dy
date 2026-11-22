export interface ProductColor {
  name: string
  nameAr: string
  hex: string
  bg: string
}

export interface ProductMeasurementEntry {
  size: string
  chest: number
  waist: number
  length: number
  shoulder?: number
  sleeve?: number
}

export type FitProfile = 'oversized' | 'regular' | 'relaxed'

export interface ProductMeasurementGuide {
  fitProfile: FitProfile
  note: string
  bodyMeasurements: Array<{ label: string; value: string }>
  garmentMeasurements: ProductMeasurementEntry[]
}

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

export interface ProductPage {
  items: Product[]
  totalCount: number
  nextOffset: number | null
}
