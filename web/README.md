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

The Next.js server proxies same-origin `/api/*` requests to FastAPI. During
development it defaults to `http://127.0.0.1:8000`; set `API_BACKEND_ORIGIN`
when the API runs elsewhere. For production builds, `API_BACKEND_ORIGIN` is
required so a missing backend route cannot silently ship.

The web app is available at `http://localhost:3000`. Test and build with:

```sh
npm test
API_BACKEND_ORIGIN=http://127.0.0.1:8000 npm run build
```

With the API and web servers running, verify the complete browser-facing
catalog → cart → COD checkout → order lookup journey through Next.js:

```sh
npm run test:integration
```

The integration test uses same-origin `/api/v1/*` URLs and carries the
HTTP-only cart cookie between requests, matching browser behavior.

## Ownership

- `src/app/`: App Router pages/layouts and Redux provider.
- `src/components/`: reusable and feature UI.
- `src/services/`: HTTP calls to FastAPI; errors are surfaced to the UI.
- `src/lib/`: Redux Toolkit store, slices, and URL-query helpers.
- `src/types/`: TypeScript shapes matching the API contract.

FastAPI is authoritative for product, inventory, cart totals, and order
creation. The current API demo uses the checked-in JSON catalog and
process-local cart/order state; see `../api/README.md` for limits. Redux stores
client-side response/interaction state only. The API's `h4_cart` cookie is
HTTP-only; the browser does not persist cart authority in localStorage.
