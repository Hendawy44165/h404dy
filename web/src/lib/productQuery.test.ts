import { describe, expect, it } from 'vitest'
import { parseProductQuery, serializeProductQuery } from './productQuery'

describe('product discovery URL state', () => {
  it('parses repeatable filters, ranges, availability, and sort from the URL', () => {
    expect(parseProductQuery('?q=linen&size=M&size=L&colorName=Bone&colorName=Black&material=cotton&inStock=false&minPrice=500&maxPrice=2500&sort=price-desc')).toEqual({
      q: 'linen',
      size: ['M', 'L'],
      colorName: ['Bone', 'Black'],
      material: 'cotton',
      inStock: false,
      minPrice: 500,
      maxPrice: 2500,
      sort: 'price-desc',
    })
  })

  it('serializes URL-safe query state and removes empty or duplicate values', () => {
    expect(serializeProductQuery({
      q: ' linen ',
      size: ['M', 'M', 'L'],
      colorName: ['Bone'],
      material: ' cotton ',
      inStock: true,
      minPrice: 0,
      maxPrice: 2500,
      sort: 'price-asc',
    })).toBe('q=linen&size=M&size=L&colorName=Bone&material=cotton&inStock=true&minPrice=0&maxPrice=2500&sort=price-asc')
  })

  it('ignores malformed optional values without losing valid query state', () => {
    expect(parseProductQuery('?q=hoodie&size=M&minPrice=-2&maxPrice=abc&inStock=yes&sort=newest')).toEqual({
      q: 'hoodie',
      size: ['M'],
      colorName: [],
      material: '',
    })
  })
})
