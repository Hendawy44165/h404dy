import type { ProductColor } from './catalog'

export interface CartProduct {
  id: string
  slug: string
  nameEn: string
  nameAr: string
  image: string
  imageAlt: string
  price: number
}

export interface CartItem {
  itemKey: string
  product: CartProduct
  selectedColor: ProductColor
  selectedSize: string
  quantity: number
  unitPrice: number
  lineTotal: number
}

export interface Cart {
  items: CartItem[]
  totalItems: number
  subtotal: number
}
