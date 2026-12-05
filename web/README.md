# H404DY Web

Next.js App Router storefront with Redux Toolkit for client-side request state.
The FastAPI/PostgreSQL backend is authoritative for products, inventory, cart
totals, checkout, and order history. No browser storage is used as commerce
authority.

## Local setup

Requires Node.js/npm and the PostgreSQL-backed API documented in
`../api/README.md`. Start the API and initialize/seed its development database,
then run:

```sh
npm ci
npm run dev
```

The Next.js server proxies same-origin `/api/*` requests to FastAPI. During
development it defaults to `http://127.0.0.1:8000`; set `API_BACKEND_ORIGIN`
when the API runs elsewhere. For production builds, `API_BACKEND_ORIGIN` is
required so a missing backend route cannot silently ship.

`src/proxy.ts` (Next.js 16 Proxy) forwards protected API requests itself so it
can inspect backend token `401`s. It refreshes and retries once, then — if the
refresh is rejected — logs out and creates a fresh guest identity with new
cookies before retrying the original request. Public catalog and auth-mutation
requests continue through the normal `/api` rewrite. When a guest fallback
happens, the response carries `x-h404dy-session-recovered: guest`; `apiRequest`
emits an event so Redux reloads the new guest's profile and cart.

The web app is available at `http://localhost:3000`. Test and build with:

```sh
npm test
API_BACKEND_ORIGIN=http://127.0.0.1:8000 npm run build
```

With the API and web servers running against PostgreSQL, verify the complete
catalog → cart → COD checkout → order lookup journey through Next.js:

```sh
npm run test:integration
```

The integration test carries the HTTP-only cart cookie between same-origin
requests, matching browser behavior. Paymob is hidden and unavailable until its
official request/webhook protocol and server configuration are verified.

## Ownership

- `src/app/`: App Router pages/layouts and the Redux provider. Each route's `page.tsx` composes that screen from its adjacent `components/` folder; the homepage uses `src/app/components/`.
- `src/components/`: application-wide UI, including the shared header, footer, and search.
- `src/services/`: typed API operations shared across routes; errors are surfaced to the UI.
- `src/app/services/`: route-specific orchestration, such as loading and combining homepage catalog data.
- `src/store/`: the single Redux Toolkit store (`store.ts`), typed hooks (`hooks.ts`), and shared slices (`features/`).
- `src/lib/`: small shared utilities such as product URL-query parsing and serialization.
- `src/types/`: TypeScript shapes matching the API contract.

Redux holds client-side interaction and API snapshots only. The backend's
`HttpOnly` guest-session cookie associates durable cart and orders with a guest.
