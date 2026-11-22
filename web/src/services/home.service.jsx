import 'server-only'

const backendOrigin = process.env.API_BACKEND_ORIGIN || 'http://127.0.0.1:8000'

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
