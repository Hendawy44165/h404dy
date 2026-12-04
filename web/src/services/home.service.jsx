/**
 * home.service.jsx
 *
 * Server-only data access for the home page product carousels. Calls the
 * backend's `/api/v1/fetch-products` endpoint directly (bypassing the browser
 * proxy) and is intended for use from React Server Components.
 */

import 'server-only'

/**
 * Backend origin used for direct server-side fetches.
 */
const backendOrigin = process.env.API_BACKEND_ORIGIN || 'http://127.0.0.1:8000'

/**
 * Fetches home-page products for a category and page.
 *
 * @param {string} category - Category key understood by the backend.
 * @param {number} [pageNumber=1] - One-based page number.
 * @returns {Promise<unknown>} Parsed JSON payload from the backend.
 * @throws {Error} When the backend responds with a non-OK status.
 */
export async function fetchHomeProducts(category, pageNumber = 1) {
  const query = new URLSearchParams({
    category,
    pageNumber: String(pageNumber),
  })
  const response = await fetch(
    `${backendOrigin}/api/v1/fetch-products?${query.toString()}`,
    { cache: 'no-store' },
  )

  if (!response.ok) {
    throw new Error(`Unable to fetch home products (${response.status})`)
  }

  return response.json()
}
