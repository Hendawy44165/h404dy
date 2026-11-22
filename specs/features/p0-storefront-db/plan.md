# P0 Storefront on PostgreSQL — Plan

## Architecture

```mermaid
flowchart LR
  Browser[Arabic Next.js pages] --> Next[Same-origin Next.js /api proxy]
  Next --> Routes[FastAPI app/router]
  Routes --> Contracts[app/models Pydantic contracts]
  Routes --> Services[app/services feature logic]
  Services --> Database[app/services/database.py]
  Database --> Session[SQLAlchemy session + transaction]
  Session --> PostgreSQL[(PostgreSQL / store.dbml)]
  SeedCLI[Explicit seed CLI] --> Database
  SeedFile[seed/catalog.json] --> SeedCLI
  Redux[Redux Toolkit] <--> Browser
  Redux -. response cache only .-> Next
```

## Layer ownership

- **Next.js App Router / components:** rendering, Arabic UX and user input.
- **Redux Toolkit:** client-side pending/error state and latest API snapshots;
  never durable commerce truth.
- **`web/src/services/`:** typed same-origin HTTP calls and error translation.
- **`api/app/router/`:** route/query/body validation, service calls, HTTP status
  mapping. No SQLAlchemy queries or business calculations.
- **`api/app/models/`:** public Pydantic contracts and SQLAlchemy ORM records
  (separate modules/types).
- **`api/app/services/`:** catalog/cart/order/payment workflows and domain
  errors.
- **`api/app/services/database.py`:** engine/session lifecycle and explicit
  PostgreSQL queries/transactions only.
- **`api/app/seed.py`:** opt-in deterministic catalog import from the one
  checked-in source file.
- **Paymob:** provider integration belongs behind a payment service; keep
  disabled unless credentials and current request/webhook protocol are
  verified.

## Dependencies and task order

1. **Requirements and gates** (this folder) → settles scope and constraints.
2. **ORM schema + DB sessions + init command** → required by both catalog and
   commerce persistence.
3. **Repeatable seed + PostgreSQL catalog queries** → powers existing category,
   product-discovery, and product-detail services.
4. **Persisted guest sessions/cart + transactional orders/inventory** → uses
   the schema and catalog repositories.
5. **Frontend contract alignment** → consumes the durable endpoints and only
   presents enabled payment methods.
6. **Fresh-DB/live validation** → blocks acceptance until real browser/API
   traffic is observed against PostgreSQL.

## Implementation tasks

- Add SQLAlchemy 2.x and a PostgreSQL driver; align `uv.lock`.
- Add ORM models for the entities in `store.dbml`; make any required seed/API
  columns explicit in both ORM and DBML.
- Replace file-backed `DatabaseService` with session-scoped PostgreSQL
  operations; do not retain runtime file fallbacks.
- Add explicit database bootstrap/health checks and ensure `.env` is loaded
  through documented commands rather than hidden defaults.
- Rewrite `seed_catalog` to normalize products/colors/variants/inventory/
  images into tables, with environment opt-in and repeatable upsert behavior.
- Refactor `fetch_categories` and `fetch_products` to use the service/data
  boundary while preserving current public API shapes.
- Split storefront product/cart/checkout/order work into feature services;
  use database sessions and transactions. Remove router module dictionaries.
- Add guest identity/session/cart persistence; store only session token hashes.
- Lock/conditionally decrement inventory in checkout; persist order snapshots;
  make duplicate checkout requests idempotent.
- Keep Paymob unavailable in UI/API until official request/HMAC/webhook
  verification is established and server credentials are present. Do not
  create a fake completed-payment state.
- Keep shipping/authentication decisions visible; do not invent production
  policies or identity providers.
- Update setup docs to start an empty local PostgreSQL database, initialize,
  seed, start API + web, and run tests.

## Drift guardrails

- Never put persistence/business logic in routers.
- Never read the seed JSON during normal requests.
- Never store carts/orders in module globals or local/session storage as the
  source of truth.
- Never pass client-submitted price, stock, order status, or payment status as
  authoritative input.
- No placeholder customer/product/payment success data in production UI.
- Every unconfigured integration must be hidden/disabled and reported
  explicitly, not represented by a success-shaped fallback.
- Keep existing `/api/v1` route names and camelCase public payloads stable
  unless the requirements and tests are updated together.
- No production Paymob credentials or live charges in automated tests.
