import Link from 'next/link'
import type { Product } from '@/types/catalog'

export default function ProductCard({ product }: { product: Product }) {
  return (
    <article className="product-card">
      <Link className="product-image" href={`/products/${product.slug}`} aria-label={`عرض ${product.nameAr}`}>
        <img src={product.image} alt={product.imageAlt} loading="lazy" />
        {product.badge && <span className="product-badge">{product.badge}</span>}
      </Link>
      <div className="product-meta"><span>{product.category}</span><span>{product.details.weight}</span></div>
      <Link className="product-name" href={`/products/${product.slug}`}>{product.nameAr}</Link>
      <div className="product-bottom">
        <div className="price">
          <strong>{product.price.toLocaleString('ar-EG')} ج.م</strong>
          {product.originalPrice > product.price && <del>{product.originalPrice.toLocaleString('ar-EG')} ج.م</del>}
        </div>
        <div className="swatches" aria-label="الألوان المتاحة">
          {product.colors.map((color) => <span key={color.name} style={{ backgroundColor: color.hex }} title={color.nameAr} />)}
        </div>
      </div>
    </article>
  )
}
