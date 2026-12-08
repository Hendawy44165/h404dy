import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import HomeFeatured from './HomeFeatured'

describe('HomeFeatured', () => {
  it('links each offer card CTA to its dedicated offers landing page', () => {
    render(<HomeFeatured />)

    const basicLinks = screen.getAllByRole('link', { name: 'اطلب الحزمة الآن' })
    expect(basicLinks).toHaveLength(2)
    expect(basicLinks[0]).toHaveAttribute('href', '/offers/duo-basic')
    expect(basicLinks[1]).toHaveAttribute('href', '/offers/earth-duo')

    const trioLink = screen.getByRole('link', { name: 'اطلب باقة التريو بخصم 700 ج' })
    expect(trioLink).toHaveAttribute('href', '/offers/trio-winter')
  })
})
