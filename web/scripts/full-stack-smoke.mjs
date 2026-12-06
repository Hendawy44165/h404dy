/**
 * full-stack-smoke.mjs
 *
 * End-to-end smoke test for the storefront proxy and backend. Exercises the
 * catalog, cart and COD checkout flow through the running Next.js app,
 * asserting cookie persistence, idempotent checkout and cart clearing.
 */

import assert from 'node:assert/strict'

/**
 * Normalized web origin under test (no trailing slash).
 */
const origin = (process.env.WEB_ORIGIN || 'http://127.0.0.1:3000').replace(/\/+$/, '')
/**
 * Latest cart cookie captured from responses and replayed on requests.
 */
let cartCookie = ''

/**
 * Performs a JSON request against the web origin and captures the cart cookie.
 *
 * @param {string} path - Request path relative to the origin.
 * @param {RequestInit} [init={}] - Optional fetch options.
 * @returns {Promise<{ response: Response, body: any }>} The response and parsed body.
 * @throws {AssertionError} When the server responds with a 5xx status.
 */
async function request(path, init = {}) {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (cartCookie) headers.set('Cookie', cartCookie)
  if (init.body) headers.set('Content-Type', 'application/json')

  const response = await fetch(`${origin}${path}`, { ...init, headers })
  const setCookie = response.headers.get('set-cookie')
  if (setCookie) cartCookie = setCookie.split(';', 1)[0]
  const body = await response.json()

  assert.equal(response.status < 500, true, `${init.method || 'GET'} ${path} failed: ${response.status} ${JSON.stringify(body)}`)
  return { response, body }
}

const { response: listingResponse, body: listing } = await request('/api/v1/products?limit=8')
assert.equal(listingResponse.status, 200, 'catalog should be reachable through the Next.js proxy')
assert.ok(listing.items.length > 0, 'catalog should contain seeded products')
assert.equal(typeof listing.totalCount, 'number')

const product = listing.items.find((candidate) =>
  Object.values(candidate.inventoryByColor || {}).some((sizes) =>
    Object.values(sizes).some((quantity) => quantity >= 2),
  ),
)
assert.ok(product, 'catalog should include at least one variant with two units')
const { response: detailResponse, body: detail } = await request(`/api/v1/products/${encodeURIComponent(product.slug)}`)
assert.equal(detailResponse.status, 200, 'product details should load through the Next.js proxy')
assert.equal(detail.id, product.id)

const variant = Object.entries(detail.inventoryByColor)
  .flatMap(([colorName, sizes]) => Object.entries(sizes)
    .filter(([, quantity]) => quantity >= 2)
    .map(([size]) => ({ colorName, size })))
  .at(0)
assert.ok(variant, 'product should have an in-stock color and size')

const { response: addResponse, body: addedCart } = await request('/api/v1/cart/items', {
  method: 'POST',
  body: JSON.stringify({
    productId: detail.id,
    colorName: variant.colorName,
    size: variant.size,
    quantity: 1,
  }),
})
assert.equal(addResponse.status, 200, 'variant should add to cart')
assert.equal(addedCart.totalItems, 1)
assert.ok(cartCookie.startsWith('h4_cart='), 'API should set the HTTP-only cart cookie through Next')

const { response: reloadResponse, body: loadedCart } = await request('/api/v1/cart')
assert.equal(reloadResponse.status, 200)
assert.equal(loadedCart.totalItems, 1, 'cart cookie should preserve cart on a subsequent same-origin request')

const line = loadedCart.items[0]
const { response: quantityResponse, body: updatedCart } = await request(
  `/api/v1/cart/items/${encodeURIComponent(line.itemKey)}`,
  { method: 'PATCH', body: JSON.stringify({ quantity: 2 }) },
)
assert.equal(quantityResponse.status, 200)
assert.equal(updatedCart.totalItems, 2)

const checkoutKey = `full-stack-smoke-${Date.now()}`
const checkoutInput = {
  delivery: {
    fullName: 'H404DY Integration Test',
    phone: '01012345678',
    governorate: 'القاهرة',
    address: 'عنوان اختبار التكامل، القاهرة',
    notes: '',
  },
  paymentMethod: 'cod',
}
const { response: checkoutResponse, body: order } = await request('/api/v1/checkout', {
  method: 'POST',
  headers: { 'Idempotency-Key': checkoutKey },
  body: JSON.stringify(checkoutInput),
})
assert.equal(checkoutResponse.status, 200, 'COD checkout should complete')
assert.equal(order.status, 'confirmed')
assert.equal(order.total, line.unitPrice * 2, 'order total should use the server cart price')

const { response: replayResponse, body: replayedOrder } = await request('/api/v1/checkout', {
  method: 'POST',
  headers: { 'Idempotency-Key': checkoutKey },
  body: JSON.stringify(checkoutInput),
})
assert.equal(replayResponse.status, 200, 'a retry with the same key should return the existing order')
assert.equal(replayedOrder.id, order.id)

const { response: orderResponse, body: storedOrder } = await request(
  `/api/v1/orders/${encodeURIComponent(order.id)}`,
)
assert.equal(orderResponse.status, 200, 'order status should be reachable through the Next.js proxy')
assert.equal(storedOrder.id, order.id)
assert.equal(storedOrder.status, 'confirmed')

const { body: emptyCart } = await request('/api/v1/cart')
assert.equal(emptyCart.totalItems, 0, 'successful checkout should clear the cart')

console.log(`Full-stack storefront smoke passed through ${origin}: ${product.slug} → cart → ${order.id}`)
