# H404DY Web

Next.js App Router storefront for H404DY. The current slice includes the Arabic
RTL homepage/catalog, product discovery/detail pages, and server-backed
anonymous cart.

## Local setup

Requires Node.js/npm and the FastAPI service documented in `../api/README.md`.
Start the API at `http://127.0.0.1:8000`, initialize and seed its database, then:

```sh
npm ci
npm run dev
```

The Next.js development server proxies same-origin `/api/*` requests to
`API_BACKEND_ORIGIN`. Copy `.env.example`
to `.env.local` only if the API runs at a different origin.

The web app is available at `http://localhost:3000`. Test and build with:

```sh
npm test
npm run build
```

## Ownership

- `src/app/`: App Router pages/layouts and Redux provider.
- `src/components/`: reusable and feature UI.
- `src/services/`: HTTP calls to FastAPI; errors are surfaced to the UI.
- `src/lib/`: Redux Toolkit store, slices, and URL-query helpers.
- `src/types/`: TypeScript shapes matching the API contract.

FastAPI/PostgreSQL are authoritative for product, inventory, cart, and pricing
data. Redux stores client-side response/interaction state only. The API's
`h4_cart` cookie is HTTP-only; the browser does not persist cart authority in
localStorage.
