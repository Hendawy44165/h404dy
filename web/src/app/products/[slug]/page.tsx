/**
 * Product detail route (`/products/[slug]`).
 * Awaits Next.js route params and delegates rendering to the client-side
 * `ProductDetail` component.
 */

import ProductDetail from './components/ProductDetail'

/**
 * Server component resolving the product slug.
 *
 * @param props Route props.
 * @param props.params Promise resolving to the dynamic `slug` segment.
 * @returns The product detail view for the requested slug.
 */
export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return <ProductDetail slug={slug} />
}
