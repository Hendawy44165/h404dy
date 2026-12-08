'use client'

/**
 * Product card component for the catalog grid.
 * Displays a single product's image, badges, metadata, interactive color swatches,
 * price, and links to its detail page.
 */

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { resolveColorImage } from '@/lib/hoodieColors'
import type { Product } from '@/types/catalog'

/**
 * Renders one catalog product as a card.
 *
 * @param props Component props.
 * @param props.product Product record with images, colors, pricing, and availability.
 * @returns An article card linking to `/products/{slug}`.
 */
export default function ProductCard({ product }: { product: Product }) {
  const [selectedColorIndex, setSelectedColorIndex] = useState(0)
  const activeColor = product.colors[selectedColorIndex] ?? product.colors[0]
  const activeImage = resolveColorImage(activeColor, product.image)
  const activeAlt = activeColor ? `${product.nameAr} - ${activeColor.nameAr}` : product.imageAlt

  return (
    <article className="products-card">
      <Link className="products-card-media" href={`/products/${product.slug}`} aria-label={`عرض ${product.nameAr}`}>
        <img src={activeImage} alt={activeAlt} loading="lazy" />
        <div className="products-card-badges">
          {product.badge && <span className="products-card-badge">{product.badge}</span>}
          {product.inStock === false && <span className="products-card-badge is-unavailable">غير متوفر</span>}
        </div>
      </Link>

      <div className="products-card-body">
        <div className="products-card-meta">
          <span>{product.category}</span>
          <span>{product.details.weight}</span>
        </div>
        <Link className="products-card-name" href={`/products/${product.slug}`}>{product.nameAr}</Link>
        {product.descriptionAr && <p className="products-card-description">{product.descriptionAr}</p>}

        <div className="products-card-colors">
          <span className="products-card-color-label">
            اللون: <b>{activeColor?.nameAr ?? 'الألوان المتاحة'}</b>
          </span>
          <div className="products-card-swatches" aria-label="الألوان المتاحة">
            {product.colors.map((color, index) => (
              <button
                key={color.name}
                type="button"
                className={index === selectedColorIndex ? 'is-active' : ''}
                style={{ backgroundColor: color.hex }}
                title={color.nameAr}
                aria-label={`${product.nameAr} - ${color.nameAr}`}
                aria-pressed={index === selectedColorIndex}
                onClick={() => setSelectedColorIndex(index)}
              />
            ))}
          </div>
        </div>

        <div className="products-card-footer">
          <div className="products-card-price">
            <strong>{product.price.toLocaleString('ar-EG')} ج.م</strong>
            {product.originalPrice > product.price && <del>{product.originalPrice.toLocaleString('ar-EG')} ج.م</del>}
          </div>
          <Link className="products-card-link" href={`/products/${product.slug}`}>
            عرض التفاصيل
            <ArrowLeft size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  )
}
