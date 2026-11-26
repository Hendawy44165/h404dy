import type { Product } from '@/types/catalog'

export default function ProductGallery({ product }: { product: Product }) {
  return (
    <div className="detail-gallery">
      <div className="detail-main-image"><img src={product.image} alt={product.imageAlt} /></div>
      {product.gallery.filter((image) => image !== product.image).slice(0, 3).map((image) => (
        <div className="detail-thumb" key={image}><img src={image} alt={product.imageAlt} loading="lazy" /></div>
      ))}
    </div>
  )
}
