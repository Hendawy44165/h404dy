/**
 * productQuery.test.ts
 *
 * Unit tests for product-discovery URL parsing and serialization. Covers full
 * filter round-trips, cleaning of duplicate/empty values, and resilience to
 * malformed optional parameters.
 */

import { describe, expect, it } from 'vitest'
import { parseProductQuery, serializeProductQuery } from './productQuery'

/**
 * Covers URL state handling for the product listing filters.
 */
describe('product discovery URL state', () => {
  /**
   * Verifies that repeatable filters, ranges, availability and sort are parsed
   * from a full query string into the expected state object.
   */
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

  /**
   * Verifies serialization trims text, removes duplicate/empty values and
   * emits parameters in a stable, URL-safe order.
   */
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

  /**
   * Verifies malformed optional values are dropped while valid search and
   * size filters are preserved.
   */
  it('ignores malformed optional values without losing valid query state', () => {
    expect(parseProductQuery('?q=hoodie&size=M&minPrice=-2&maxPrice=abc&inStock=yes&sort=newest')).toEqual({
      q: 'hoodie',
      size: ['M'],
      colorName: [],
      material: '',
    })
  })
})
