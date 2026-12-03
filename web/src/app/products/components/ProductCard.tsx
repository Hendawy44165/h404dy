import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import type { Product } from '@/types/catalog'

export default function ProductCard({ product }: { product: Product }) {
  return (
    <article className="products-card">
      <Link className="products-card-media" href={`/products/${product.slug}`} aria-label={`عرض ${product.nameAr}`}>
        <img src={product.image} alt={product.imageAlt} loading="lazy" />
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
          <span className="products-card-color-label">الألوان المتاحة</span>
          <div className="products-card-swatches" aria-label="الألوان المتاحة">
            {product.colors.map((color) => (
              <span
                key={color.name}
                style={{ backgroundColor: color.hex }}
                title={color.nameAr}
                role="img"
                aria-label={color.nameAr}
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
